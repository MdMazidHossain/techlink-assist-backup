import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { AuditService } from '../audit/audit.service';
import { AttendanceService } from '../attendance/attendance.service';
import { isValidMonth, ymd, toLocal } from '../attendance/attendance.utils';
import { buildPayslipHtml } from './payslip.template';
import { buildPayslipPdf } from './payslip.pdf';

const ALLOWANCE_KEYS = ['houseRent', 'medical', 'transport', 'other'];
const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

function cleanAllowances(input: any): Record<string, number> {
  const out: Record<string, number> = {};
  if (input && typeof input === 'object') {
    for (const k of ALLOWANCE_KEYS) {
      const v = Number(input[k]);
      if (!isNaN(v) && v > 0) out[k] = round2(v);
    }
  }
  return out;
}

function sumAllowances(a: any): number {
  if (!a || typeof a !== 'object') return 0;
  const values = Object.values(a) as any[];
  return round2(values.reduce((s: number, v: any) => s + (Number(v) || 0), 0));
}

function csvCell(v: any): string {
  const s = String(v === null || v === undefined ? '' : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

@Injectable()
export class PayrollService {
  constructor(
    private prisma: PrismaService,
    private attendance: AttendanceService,
    private email: EmailService,
    private audit: AuditService,
  ) {}

  // ================= SALARY STRUCTURE =================
  async getSalaryStructure(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, status: 'ACTIVE', role: { not: 'SUPER_ADMIN' } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        baseSalary: true,
        allowances: true,
        overtimeRate: true,
        designation: { select: { name: true } },
      },
      orderBy: { firstName: 'asc' },
    });
  }

  async setSalary(tenantId: string, userId: string, data: any) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, tenantId } });
    if (!user) throw new NotFoundException('Employee not found');

    const base = Number(data && data.baseSalary);
    if (isNaN(base) || base < 0) throw new BadRequestException('Base salary must be 0 or more');

    const upd: any = { baseSalary: base, allowances: cleanAllowances(data ? data.allowances : null) };
    if (data && data.overtimeRate !== undefined) {
      const r = Number(data.overtimeRate);
      if (isNaN(r) || r < 0) throw new BadRequestException('Overtime rate must be 0 or more');
      upd.overtimeRate = r;
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: upd,
      select: { id: true, baseSalary: true, allowances: true, overtimeRate: true },
    });
  }

  // ================= GENERATE PAYROLL =================
  async generate(tenantId: string, month: string) {
    if (!isValidMonth(month)) throw new BadRequestException('Month must be in YYYY-MM format');

    const settings = await this.attendance.getSettings(tenantId);
    const currentMonth = ymd(toLocal(settings.timezoneOffsetMinutes)).slice(0, 7);
    if (month > currentMonth) throw new BadRequestException('Cannot generate payroll for a future month');

    const data = await this.attendance.getMonthData(tenantId, month);
    const ids = data.users.map((u) => u.userId);

    const salaryUsers = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, baseSalary: true, allowances: true, overtimeRate: true, exemptFromAttendance: true },
    });
    const salaryMap = new Map<string, any>();
    salaryUsers.forEach((s) => salaryMap.set(s.id, s));

    const existing = await this.prisma.payslip.findMany({ where: { tenantId, month } });
    const existingMap = new Map<string, any>();
    existing.forEach((p) => existingMap.set(p.userId, p));

    // Manual deduction changes made by the admin (kept when payroll is generated again)
    const adjRows = await this.prisma.payrollAdjustment.findMany({ where: { tenantId, month } });
    const adjMap = new Map<string, any>();
    adjRows.forEach((a) => adjMap.set(a.userId, a));

    // Approved PAID half-day leaves of this month: that half day is not deducted from salary
    const mp = month.split('-');
    const monthStart = new Date(Date.UTC(Number(mp[0]), Number(mp[1]) - 1, 1));
    const monthEnd = new Date(Date.UTC(Number(mp[0]), Number(mp[1]), 1));
    const hdLeaves = await this.prisma.leaveRequest.findMany({
      where: { tenantId, status: 'APPROVED', isHalfDay: true, startDate: { gte: monthStart, lt: monthEnd } },
    });
    const hdPolicies = await this.prisma.leavePolicy.findMany({ where: { tenantId } });
    const paidTypes = new Set<string>(hdPolicies.filter((p) => p.isPaid).map((p) => p.leaveType));
    const paidHalfLeave = new Map<string, Set<string>>();
    hdLeaves.forEach((l) => {
      if (!paidTypes.has(l.leaveType)) return;
      if (!paidHalfLeave.has(l.userId)) paidHalfLeave.set(l.userId, new Set<string>());
      paidHalfLeave.get(l.userId)!.add(l.startDate.toISOString().slice(0, 10));
    });

    let generated = 0;
    let skipped = 0;

    for (const u of data.users) {
      const sal = salaryMap.get(u.userId);
      const baseSalary = Number(sal && sal.baseSalary ? sal.baseSalary : 0);
      if (baseSalary <= 0) {
        skipped++;
        continue;
      }

      const allowances = cleanAllowances(sal ? sal.allowances : null);
      const totalAllowances = sumAllowances(allowances);
      const s = u.summary;

      const lateRuleOn = (settings as any).enableLateDeduction === true;
      const lateAbsentDays = !lateRuleOn && settings.lateCountForAbsent > 0 ? Math.floor(s.late / settings.lateCountForAbsent) : 0;
      const absenceOn = (settings as any).enableAbsenceDeduction !== false;
      const deductDays = (absenceOn ? s.absent : 0) + s.unpaidLeave + lateAbsentDays;
      const perDay = u.totalWorkingDays > 0 ? baseSalary / u.totalWorkingDays : 0;
      let absentDeduction = round2(perDay * deductDays);
      let lateDeduction = lateRuleOn ? this.calcLateDeduction(settings as any, u, perDay) : 0;
      const halfDays = this.countHalfDays(settings as any, u, data.today, paidHalfLeave.get(u.userId));
      let halfDayDeduction = round2(perDay * 0.5 * halfDays);
      const adj = adjMap.get(u.userId);
      if (adj) {
        if (adj.absenceDeduction !== null && adj.absenceDeduction !== undefined) absentDeduction = round2(Number(adj.absenceDeduction));
        if (adj.lateDeduction !== null && adj.lateDeduction !== undefined) lateDeduction = round2(Number(adj.lateDeduction));
        if (adj.halfDayDeduction !== null && adj.halfDayDeduction !== undefined) halfDayDeduction = round2(Number(adj.halfDayDeduction));
      }
      // Exempt from Check-In/Check-Out: full salary, no attendance deduction at all
      const exempt = !!(sal && sal.exemptFromAttendance);
      if (exempt) {
        absentDeduction = 0;
        lateDeduction = 0;
        halfDayDeduction = 0;
      }
      const prevSlip = existingMap.get(u.userId);
      const otherDeduction = Number(prevSlip && prevSlip.otherDeduction ? prevSlip.otherDeduction : 0);
      const deduction = Math.min(baseSalary, round2(absentDeduction + lateDeduction + halfDayDeduction + otherDeduction));

      const userRate = Number(sal && sal.overtimeRate ? sal.overtimeRate : 0);
      const overtimeRate = userRate > 0 ? userRate : Number(settings.defaultOvertimeRate || 0);

      const prev = existingMap.get(u.userId);
      const bonus = Number(prev && prev.bonus ? prev.bonus : 0);
      const overtimeHours = Number(prev && prev.overtimeHours ? prev.overtimeHours : 0);
      const overtimePay = round2(overtimeHours * overtimeRate);
      const netPay = round2(baseSalary + totalAllowances + overtimePay + bonus - deduction);

      const fields = {
        halfDays,
        halfDayDeduction,
        userName: u.name,
        userEmail: u.email,
        designation: u.designation || null,
        baseSalary,
        allowances,
        totalAllowances,
        totalWorkingDays: u.totalWorkingDays,
        presentDays: s.present,
        lateDays: s.late,
        leaveDays: s.onLeave,
        unpaidLeaveDays: s.unpaidLeave,
        absentDays: s.absent,
        lateAbsentDays,
        deduction,
        overtimeRate,
        overtimePay,
        netPay,
      };

      await this.prisma.payslip.upsert({
        where: { userId_month: { userId: u.userId, month } },
        update: { ...fields, lateDeduction, otherDeduction },
        create: { tenantId, userId: u.userId, month, bonus: 0, overtimeHours: 0, ...fields, lateDeduction, otherDeduction },
      });
      generated++;
    }

    return { month, generated, skipped };
  }

  // Late deduction rule, taken from Attendance Settings
  private calcLateDeduction(settings: any, u: any, perDay: number): number {
    const amount = Number(settings.lateDeductionAmount || 0);
    if (!(amount > 0)) return 0;
    const grace = Number(settings.lateGraceMinutes || 0);
    const freeLates = Number(settings.lateLimitPerMonth || 0);
    const lateDays = (u.days || []).filter((d: any) => d.status === 'LATE' && (d.edited || Number(d.lateMinutes || 0) > grace)).length;
    const chargeable = Math.max(0, lateDays - freeLates);
    if (chargeable === 0) return 0;
    const type = String(settings.lateDeductionType || 'PERCENT');
    let perLate = 0;
    if (type === 'DAYS') perLate = perDay * amount;
    else if (type === 'FIXED') perLate = amount;
    else perLate = perDay * (amount / 100);
    return round2(perLate * chargeable);
  }

  // Manual extra deduction typed by the admin on one salary slip (kept when payroll is generated again)
  async setOtherDeduction(tenantId: string, id: string, value: any) {
    const slip: any = await this.prisma.payslip.findFirst({ where: { id, tenantId } });
    if (!slip) throw new NotFoundException('Salary slip not found');
    const other = Number(value);
    if (isNaN(other) || other < 0) throw new BadRequestException('Deduction must be 0 or more');
    const deduction = Math.max(0, round2(slip.deduction - Number(slip.otherDeduction || 0) + other));
    const netPay = round2(slip.baseSalary + slip.totalAllowances + slip.overtimePay + slip.bonus - deduction);
    return this.prisma.payslip.update({ where: { id }, data: { otherDeduction: other, deduction, netPay } as any });
  }

  // Half days: worked fewer hours than the limit, or forgot to clock out (unless forgiven in settings)
  private countHalfDays(settings: any, u: any, today: string, excused?: Set<string>): number {
    if (settings.enableHalfDay !== true) return 0;
    const limitMin = Math.round(Number(settings.halfDayHourThreshold || 0) * 60);
    if (!(limitMin > 0)) return 0;
    const forgive = settings.forgiveMissedCheckIn === true;
    let count = 0;
    for (const d of u.days || []) {
      if (d.status !== 'PRESENT' && d.status !== 'LATE') continue;
      if (!d.clockIn) continue;
      if (excused && excused.has(d.date)) continue;
      if (d.clockOut) {
        if (Number(d.workedMinutes || 0) < limitMin) count++;
      } else if (d.date < today && !forgive) {
        count++;
      }
    }
    return count;
  }

  // Admin can change bonus, overtime hours and an extra deduction on a slip that is already generated
  async adjustSlip(tenantId: string, id: string, data: any) {
    const slip: any = await this.prisma.payslip.findFirst({ where: { id, tenantId } });
    if (!slip) throw new NotFoundException('Salary slip not found');

    const bonus = data && data.bonus !== undefined ? Number(data.bonus) : Number(slip.bonus || 0);
    const hours = data && data.overtimeHours !== undefined ? Number(data.overtimeHours) : Number(slip.overtimeHours || 0);
    const other = data && data.otherDeduction !== undefined ? Number(data.otherDeduction) : Number(slip.otherDeduction || 0);

    if (isNaN(bonus) || bonus < 0) throw new BadRequestException('Bonus must be 0 or more');
    if (isNaN(hours) || hours < 0 || hours > 744) throw new BadRequestException('Overtime hours must be between 0 and 744');
    if (isNaN(other) || other < 0) throw new BadRequestException('Extra deduction must be 0 or more');

    const overtimePay = round2(hours * Number(slip.overtimeRate || 0));
    const gross = round2(Number(slip.baseSalary) + Number(slip.totalAllowances || 0) + overtimePay + bonus);
    const deduction = Math.min(gross, Math.max(0, round2(Number(slip.deduction || 0) - Number(slip.otherDeduction || 0) + other)));
    const netPay = round2(gross - deduction);

    return this.prisma.payslip.update({
      where: { id },
      data: { bonus, overtimeHours: hours, overtimePay, otherDeduction: other, deduction, netPay } as any,
    });
  }

  // Admin: change the absence / late / half-day deduction of one slip. Reason is required and saved in the Audit Log.
  async editDeductions(tenantId: string, id: string, user: any, data: any) {
    const slip: any = await this.prisma.payslip.findFirst({ where: { id, tenantId } });
    if (!slip) throw new NotFoundException('Salary slip not found');

    const body: any = data || {};
    const reason = String(body.reason ? body.reason : '').trim();
    if (!reason) throw new BadRequestException('Reason is required');
    if (reason.length > 300) throw new BadRequestException('Reason is too long (max 300 characters)');

    const keys = ['absenceDeduction', 'lateDeduction', 'halfDayDeduction'];
    const touched = keys.filter((k) => body[k] !== undefined && body[k] !== null && body[k] !== '');
    if (touched.length === 0) throw new BadRequestException('Nothing to change');

    const oldLate = round2(Number(slip.lateDeduction || 0));
    const oldHalf = round2(Number(slip.halfDayDeduction || 0));
    const oldOther = round2(Number(slip.otherDeduction || 0));
    const oldAbsence = Math.max(0, round2(Number(slip.deduction || 0) - oldLate - oldHalf - oldOther));

    const pick = (k: string, old: number): number => {
      if (touched.indexOf(k) === -1) return old;
      const n = Number(body[k]);
      if (isNaN(n) || n < 0 || n > 100000000) throw new BadRequestException('Deduction must be 0 or more');
      return round2(n);
    };
    const absence = pick('absenceDeduction', oldAbsence);
    const late = pick('lateDeduction', oldLate);
    const half = pick('halfDayDeduction', oldHalf);

    const gross = round2(Number(slip.baseSalary || 0) + Number(slip.totalAllowances || 0) + Number(slip.overtimePay || 0) + Number(slip.bonus || 0));
    const deduction = Math.min(gross, round2(absence + late + half + oldOther));
    const netPay = round2(gross - deduction);

    const adjData: any = { reason, editedById: user.userId };
    if (touched.indexOf('absenceDeduction') !== -1) adjData.absenceDeduction = absence;
    if (touched.indexOf('lateDeduction') !== -1) adjData.lateDeduction = late;
    if (touched.indexOf('halfDayDeduction') !== -1) adjData.halfDayDeduction = half;

    await this.prisma.payrollAdjustment.upsert({
      where: { userId_month: { userId: slip.userId, month: slip.month } },
      update: adjData,
      create: { tenantId, userId: slip.userId, month: slip.month, ...adjData },
    });

    const saved = await this.prisma.payslip.update({
      where: { id },
      data: { lateDeduction: late, halfDayDeduction: half, deduction, netPay } as any,
    });

    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'PAYROLL_DEDUCTION_EDITED',
      entity: 'Payslip',
      entityId: id,
      changes: {
        employee: slip.userName,
        month: slip.month,
        reason,
        before: { absence: oldAbsence, late: oldLate, halfDay: oldHalf, deduction: Number(slip.deduction || 0), netPay: Number(slip.netPay || 0) },
        after: { absence, late, halfDay: half, deduction, netPay },
      },
    });
    return saved;
  }

  async list(tenantId: string, month?: string, search?: string, status?: string) {
    const where: any = { tenantId };
    if (month) {
      if (!isValidMonth(month)) throw new BadRequestException('Month must be in YYYY-MM format');
      where.month = month;
    }
    const tokens = String(search || '').trim().split(/\s+/).filter(Boolean).slice(0, 6);
    if (tokens.length > 0) {
      where.AND = tokens.map((t: string) => ({
        OR: [
          { userName: { contains: t, mode: 'insensitive' } },
          { userEmail: { contains: t, mode: 'insensitive' } },
        ],
      }));
    }
    const st = String(status || '').trim().toUpperCase();
    if (st === 'SENT') where.emailSentAt = { not: null };
    else if (st === 'NOT_SENT') where.emailSentAt = null;
    return this.prisma.payslip.findMany({ where, orderBy: [{ month: 'desc' }, { userName: 'asc' }] });
  }

  async myPayslips(tenantId: string, user: any) {
    await this.assertCanViewOwn(user);
    const userId: string = user.userId;
    return this.prisma.payslip.findMany({
      where: { tenantId, userId },
      orderBy: { month: 'desc' },
    });
  }

  async setBonus(tenantId: string, id: string, bonusValue: any) {
    const slip = await this.prisma.payslip.findFirst({ where: { id, tenantId } });
    if (!slip) throw new NotFoundException('Salary slip not found');
    const bonus = Number(bonusValue);
    if (isNaN(bonus) || bonus < 0) throw new BadRequestException('Bonus must be 0 or more');
    const netPay = round2(slip.baseSalary + slip.totalAllowances + slip.overtimePay + bonus - slip.deduction);
    return this.prisma.payslip.update({ where: { id }, data: { bonus, netPay } });
  }

  async setOvertime(tenantId: string, id: string, hoursValue: any) {
    const slip = await this.prisma.payslip.findFirst({ where: { id, tenantId } });
    if (!slip) throw new NotFoundException('Salary slip not found');
    const hours = Number(hoursValue);
    if (isNaN(hours) || hours < 0 || hours > 744) throw new BadRequestException('Overtime hours must be between 0 and 744');
    const overtimePay = round2(hours * slip.overtimeRate);
    const netPay = round2(slip.baseSalary + slip.totalAllowances + overtimePay + slip.bonus - slip.deduction);
    return this.prisma.payslip.update({ where: { id }, data: { overtimeHours: hours, overtimePay, netPay } });
  }

  // ================= HR SHEET (CSV, opens in Excel) =================
  async exportCsv(tenantId: string, month: string) {
    await this.generate(tenantId, month);
    const slips = await this.prisma.payslip.findMany({ where: { tenantId, month }, orderBy: { userName: 'asc' } });

    const header = [
      'Month', 'Employee', 'Email', 'Designation', 'Working Days', 'Present Days', 'Late Days',
      'Paid Leave Days', 'Unpaid Leave Days', 'Absent Days', 'Late Counted As Absent',
      'Base Salary', 'Allowances', 'Overtime Hours', 'Overtime Rate', 'Overtime Pay',
      'Bonus', 'Deduction', 'Net Pay',
    ];
    const lines: string[] = [header.map(csvCell).join(',')];
    slips.forEach((s) => {
      lines.push([
        s.month, s.userName, s.userEmail, s.designation || '', s.totalWorkingDays, s.presentDays, s.lateDays,
        s.leaveDays, s.unpaidLeaveDays, s.absentDays, s.lateAbsentDays,
        s.baseSalary, s.totalAllowances, s.overtimeHours, s.overtimeRate, s.overtimePay,
        s.bonus, s.deduction, s.netPay,
      ].map(csvCell).join(','));
    });
    return '\uFEFF' + lines.join('\r\n');
  }

  // An employee may open his/her own salary slips only when the company allows it AND the employee has VIEW_PAYSLIP
  private async assertCanViewOwn(user: any) {
    if (user.role === 'COMPANY_ADMIN' || user.role === 'SUPER_ADMIN') return;
    if (await this.canManage(user)) return;
    const settings = await this.prisma.attendanceSetting.findUnique({ where: { tenantId: user.tenantId } });
    if (settings && settings.allowEmployeeToViewPayslip === false) {
      throw new ForbiddenException('Payslip viewing is turned off by your Company Admin');
    }
    const u = await this.prisma.user.findUnique({ where: { id: user.userId }, select: { permissions: true } });
    const perms: any[] = u && Array.isArray(u.permissions) ? (u.permissions as any[]) : [];
    if (perms.indexOf('VIEW_PAYSLIP') === -1) {
      throw new ForbiddenException('You do not have permission to view payslips');
    }
  }

  // ================= ACCESS + HTML / PDF =================
  private async canManage(user: any): Promise<boolean> {
    if (user.role === 'COMPANY_ADMIN' || user.role === 'SUPER_ADMIN') return true;
    const u = await this.prisma.user.findUnique({ where: { id: user.userId }, select: { permissions: true } });
    const perms: any[] = u && Array.isArray(u.permissions) ? (u.permissions as any[]) : [];
    return perms.includes('MANAGE_PAYROLL');
  }

  private async getAllowedSlip(tenantId: string, id: string, user: any) {
    const slip = await this.prisma.payslip.findFirst({ where: { id, tenantId } });
    if (!slip) throw new NotFoundException('Salary slip not found');
    if (slip.userId === user.userId && !(await this.canManage(user))) await this.assertCanViewOwn(user);
    if (slip.userId !== user.userId) {
      const ok = await this.canManage(user);
      if (!ok) throw new ForbiddenException('You can only view your own salary slip');
    }
    return slip;
  }

  private async companyName(tenantId: string): Promise<string> {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } });
    return tenant ? tenant.name : 'Company';
  }

  async getSlipHtml(tenantId: string, id: string, user: any) {
    const slip = await this.getAllowedSlip(tenantId, id, user);
    const html = buildPayslipHtml(slip, await this.companyName(tenantId), true);
    return { html, filename: 'salary-slip-' + slip.month + '.html' };
  }

  async getSlipPdf(tenantId: string, id: string, user: any) {
    const slip = await this.getAllowedSlip(tenantId, id, user);
    const pdf = await buildPayslipPdf(slip, await this.companyName(tenantId));
    return { pdf, filename: 'salary-slip-' + slip.month + '.pdf' };
  }

  // ================= EMAIL =================
  async sendEmails(tenantId: string, month?: string, payslipId?: string) {
    if (!process.env.SMTP_HOST) {
      return { smtpConfigured: false, attempted: 0 };
    }

    const where: any = { tenantId };
    if (payslipId) {
      where.id = payslipId;
    } else {
      if (!month || !isValidMonth(month)) throw new BadRequestException('Month must be in YYYY-MM format');
      where.month = month;
    }

    const slips = await this.prisma.payslip.findMany({ where });
    if (payslipId && slips.length === 0) throw new NotFoundException('Salary slip not found');

    const companyName = await this.companyName(tenantId);

    let attempted = 0;
    for (const slip of slips) {
      if (!slip.userEmail) continue;
      const html = buildPayslipHtml(slip, companyName, false);
      await this.email.sendEmail(slip.userEmail, '[ITSM Pro] Salary Slip - ' + slip.month, html);
      await this.prisma.payslip.update({ where: { id: slip.id }, data: { emailSentAt: new Date() } });
      attempted++;
    }
    return { smtpConfigured: true, attempted };
  }
}