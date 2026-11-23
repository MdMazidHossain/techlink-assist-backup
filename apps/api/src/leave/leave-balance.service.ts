import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LeavePolicyService } from './leave-policy.service';
import { EmailService } from '../email/email.service';
import { AttendanceService } from '../attendance/attendance.service';

function parseYear(v: any, fallback: number): number {
  const s = v === undefined || v === null ? '' : String(v);
  return /^\d{4}$/.test(s) ? Number(s) : fallback;
}

function ymdOf(d: any): string {
  return new Date(d).toISOString().slice(0, 10);
}


@Injectable()
export class LeaveBalanceService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private policies: LeavePolicyService,
    private email: EmailService,
    private attendance: AttendanceService,
  ) {}

  private shape(b: any, p: any) {
    return {
      id: b.id,
      leavePolicyId: p.id,
      leaveType: p.leaveType,
      name: p.name,
      isPaid: p.isPaid,
      allocated: b.allocated,
      carriedForward: b.carriedForward,
      used: b.used,
      remaining: b.remaining,
    };
  }

  // Finds the balance row, or creates it from the policy (with carry forward if enabled)
  async getOrCreate(tenantId: string, userId: string, policy: any, year: number) {
    const where = { userId_leavePolicyId_year: { userId, leavePolicyId: policy.id, year } };
    const found = await this.prisma.leaveBalance.findUnique({ where });
    if (found) return found;

    let carried = 0;
    if (policy.isCarryForward) {
      const prev = await this.prisma.leaveBalance.findUnique({
        where: { userId_leavePolicyId_year: { userId, leavePolicyId: policy.id, year: year - 1 } },
      });
      if (prev && prev.remaining > 0) carried = prev.remaining;
    }
    const allocated = policy.totalDays + carried;
    try {
      return await this.prisma.leaveBalance.create({
        data: { tenantId, userId, leavePolicyId: policy.id, year, allocated, carriedForward: carried, used: 0, remaining: allocated },
      });
    } catch (e: any) {
      if (e && e.code === 'P2002') {
        const again = await this.prisma.leaveBalance.findUnique({ where });
        if (again) return again;
      }
      throw e;
    }
  }

  // Admin: all employees x all active leave types for one year
  async yearBalances(tenantId: string, yearInput?: any) {
    const year = parseYear(yearInput, await this.policies.currentYear(tenantId));
    await this.policies.ensureDefaults(tenantId);

    const policies = await this.prisma.leavePolicy.findMany({
      where: { tenantId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
    const users = await this.prisma.user.findMany({
      where: { tenantId, status: 'ACTIVE', role: { not: 'SUPER_ADMIN' } },
      select: { id: true, firstName: true, lastName: true, email: true },
      orderBy: { firstName: 'asc' },
    });
    const existing = await this.prisma.leaveBalance.findMany({ where: { tenantId, year } });
    const have = new Set<string>(existing.map((b) => b.userId + '|' + b.leavePolicyId));

    const prevMap = new Map<string, number>();
    if (policies.some((p) => p.isCarryForward)) {
      const prev = await this.prisma.leaveBalance.findMany({ where: { tenantId, year: year - 1 } });
      prev.forEach((b) => prevMap.set(b.userId + '|' + b.leavePolicyId, b.remaining));
    }

    const toCreate: any[] = [];
    for (const u of users) {
      for (const p of policies) {
        const key = u.id + '|' + p.id;
        if (have.has(key)) continue;
        const carried = p.isCarryForward ? Math.max(0, prevMap.get(key) || 0) : 0;
        const allocated = p.totalDays + carried;
        toCreate.push({ tenantId, userId: u.id, leavePolicyId: p.id, year, allocated, carriedForward: carried, used: 0, remaining: allocated });
      }
    }
    if (toCreate.length > 0) {
      await this.prisma.leaveBalance.createMany({ data: toCreate, skipDuplicates: true });
    }
    const all = toCreate.length > 0 ? await this.prisma.leaveBalance.findMany({ where: { tenantId, year } }) : existing;

    const polMap = new Map<string, any>();
    policies.forEach((p) => polMap.set(p.id, p));
    const byUser = new Map<string, any[]>();
    all.forEach((b) => {
      const p = polMap.get(b.leavePolicyId);
      if (!p) return;
      if (!byUser.has(b.userId)) byUser.set(b.userId, []);
      byUser.get(b.userId)!.push(this.shape(b, p));
    });

    return {
      year,
      policies: policies.map((p) => ({
        id: p.id, leaveType: p.leaveType, name: p.name, totalDays: p.totalDays, isPaid: p.isPaid, isCarryForward: p.isCarryForward,
      })),
      employees: users.map((u) => ({
        userId: u.id,
        name: u.firstName + ' ' + u.lastName,
        email: u.email,
        balances: byUser.get(u.id) || [],
      })),
    };
  }

  // Employee: own balance, only if the admin allows it
  async myBalance(tenantId: string, user: any, yearInput?: any) {
    const year = parseYear(yearInput, await this.policies.currentYear(tenantId));
    const isAdmin = user.role === 'COMPANY_ADMIN' || user.role === 'SUPER_ADMIN';
    const settings = await this.prisma.attendanceSetting.findUnique({ where: { tenantId } });
    const me = await this.prisma.user.findUnique({ where: { id: user.userId }, select: { canViewLeaveBalance: true } });
    const allowed = isAdmin || !!(me && me.canViewLeaveBalance);
    if (!allowed) return { visible: false, year, balances: [] };

    await this.policies.ensureDefaults(tenantId);
    const policies = await this.prisma.leavePolicy.findMany({
      where: { tenantId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
    const balances: any[] = [];
    for (const p of policies) {
      const b = await this.getOrCreate(tenantId, user.userId, p, year);
      balances.push(this.shape(b, p));
    }
    return { visible: true, year, balances };
  }

  // Admin: manually change allocated days of one balance row
  async adjust(tenantId: string, user: any, id: string, data: any) {
    const b = await this.prisma.leaveBalance.findFirst({ where: { id, tenantId } });
    if (!b) throw new NotFoundException('Leave balance not found');
    const n = Number(data && data.allocated);
    if (!Number.isInteger(n) || n < 0 || n > 1000) {
      throw new BadRequestException('Allocated days must be a whole number from 0 to 1000');
    }
    const saved = await this.prisma.leaveBalance.update({
      where: { id },
      data: { allocated: n, remaining: n - b.used },
    });
    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'LEAVE_BALANCE_ADJUSTED',
      entity: 'LeaveBalance',
      entityId: id,
      changes: { employeeId: b.userId, year: b.year, from: b.allocated, to: n },
    });
    return saved;
  }

  // Called when a leave is approved: auto deduction (working days only, split by year)
  async deductOnApproval(tenantId: string, leave: any, byYear: Record<string, number>) {
    const policy = await this.prisma.leavePolicy.findFirst({ where: { tenantId, leaveType: leave.leaveType } });
    if (!policy) return null;
    const done: { year: number; days: number }[] = [];
    let total = 0;
    for (const y of Object.keys(byYear || {})) {
      const days = Number(byYear[y]);
      if (!(days > 0)) continue;
      const year = Number(y);
      const bal = await this.getOrCreate(tenantId, leave.userId, policy, year);
      await this.prisma.leaveBalance.update({
        where: { id: bal.id },
        data: { used: { increment: days }, remaining: { decrement: days } },
      });
      done.push({ year, days });
      total += days;
    }
    return { leaveType: leave.leaveType, days: total, years: done };
  }
  // Shown to the admin next to a pending request
  async snapshot(tenantId: string, leave: any) {
    const policy = await this.prisma.leavePolicy.findFirst({ where: { tenantId, leaveType: leave.leaveType } });
    if (!policy) return null;
    const year = Number(ymdOf(leave.startDate).slice(0, 4));
    const b = await this.getOrCreate(tenantId, leave.userId, policy, year);
    return { year, allocated: b.allocated, used: b.used, remaining: b.remaining };
  }

  // Admin: one employee's leave requests for one month (month = 0 -> whole year)
  async details(tenantId: string, userId: string, monthInput?: any, yearInput?: any) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, tenantId },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    if (!user) throw new NotFoundException('Employee not found');

    const now = new Date();
    const year = parseYear(yearInput, now.getUTCFullYear());
    const mRaw = monthInput === undefined || monthInput === null ? '' : String(monthInput);
    let month = /^\d{1,2}$/.test(mRaw) ? Number(mRaw) : now.getUTCMonth() + 1;
    if (month < 0 || month > 12) month = now.getUTCMonth() + 1;
    const from = month === 0 ? new Date(Date.UTC(year, 0, 1)) : new Date(Date.UTC(year, month - 1, 1));
    const to = month === 0 ? new Date(Date.UTC(year + 1, 0, 1)) : new Date(Date.UTC(year, month, 1));

    const rows = await this.prisma.leaveRequest.findMany({
      where: { tenantId, userId, startDate: { lt: to }, endDate: { gte: from } },
      orderBy: { startDate: 'asc' },
    });
    const pols = await this.prisma.leavePolicy.findMany({ where: { tenantId }, select: { leaveType: true, name: true } });
    const names = new Map<string, string>();
    pols.forEach((p) => names.set(p.leaveType, p.name));

    let approvedDays = 0;
    let pendingDays = 0;
    let rejectedDays = 0;
    const leaves: any[] = [];
    for (const r of rows) {
      const s = ymdOf(r.startDate);
      const e = ymdOf(r.endDate);
      let days = Math.round((new Date(e).getTime() - new Date(s).getTime()) / 86400000) + 1;
      try {
        const wd = await this.attendance.calculateWorkingDays(tenantId, userId, s, e);
        days = wd.total;
      } catch (ex) {}
      if (r.isHalfDay) days = 0.5;
      const st = String(r.status);
      if (st === 'APPROVED') approvedDays += days;
      else if (st === 'PENDING') pendingDays += days;
      else if (st === 'REJECTED') rejectedDays += days;
      leaves.push({
        id: r.id,
        leaveType: r.leaveType,
        leaveTypeName: names.get(r.leaveType) || r.leaveType,
        isHalfDay: r.isHalfDay,
        startDate: s,
        endDate: e,
        days,
        status: st,
        supervisorStatus: r.supervisorStatus,
        reason: r.reason,
        rejectionReason: r.rejectionReason,
        createdAt: r.createdAt,
      });
    }

    return {
      employee: { userId: user.id, name: (user.firstName + ' ' + user.lastName).trim(), email: user.email },
      year,
      month,
      from: ymdOf(from),
      to: ymdOf(new Date(to.getTime() - 86400000)),
      summary: { totalRequests: leaves.length, approvedDays, pendingDays, rejectedDays },
      leaves,
    };
  }

  // Admin: email one employee a full breakdown of all their leave balances
  async remindUser(tenantId: string, admin: any, userId: string, yearInput?: any) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, tenantId, status: 'ACTIVE' },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
    if (!user) throw new NotFoundException('Employee not found');
    if (!user.email) throw new BadRequestException('This employee has no email address');
    if (!process.env.SMTP_HOST) {
      throw new BadRequestException('Email (SMTP) is not configured on the server, so the reminder cannot be sent');
    }

    const year = parseYear(yearInput, await this.policies.currentYear(tenantId));
    await this.policies.ensureDefaults(tenantId);
    const policies = await this.prisma.leavePolicy.findMany({
      where: { tenantId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });

    const rows: { name: string; allocated: number; used: number; remaining: number }[] = [];
    for (const p of policies) {
      const b = await this.getOrCreate(tenantId, user.id, p, year);
      if (b.allocated > 0) rows.push({ name: p.name, allocated: b.allocated, used: b.used, remaining: b.remaining });
    }
    if (rows.length === 0) throw new BadRequestException('This employee has no leave balance to report');

    // Bengali text is written as unicode escapes so the file stays safe on any terminal
    const BN = ['\u09E6', '\u09E7', '\u09E8', '\u09E9', '\u09EA', '\u09EB', '\u09EC', '\u09ED', '\u09EE', '\u09EF'];
    const bn = (n: number | string) => String(n).replace(/\d/g, (d) => BN[Number(d)]);
    const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const DEAR = '\u09AA\u09CD\u09B0\u09BF\u09AF\u09BC';
    const YOUR_CURRENT = '\u0986\u09AA\u09A8\u09BE\u09B0 \u09AC\u09B0\u09CD\u09A4\u09AE\u09BE\u09A8';
    const DAYS_LEFT = '\u09A6\u09BF\u09A8 \u09AC\u09BE\u0995\u09BF';
    const USED = '\u09AC\u09CD\u09AF\u09AC\u09B9\u09C3\u09A4';
    const TOTAL = '\u09AE\u09CB\u099F';
    const PLEASE_PLAN = '\u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u0986\u09AA\u09A8\u09BE\u09B0 \u099B\u09C1\u099F\u09BF \u09AA\u09B0\u09BF\u0995\u09B2\u09CD\u09AA\u09A8\u09BE \u0995\u09B0\u09C1\u09A8\u0964';

    const fullName = (user.firstName + ' ' + user.lastName).trim();
    const items = rows
      .map(
        (r) =>
          '<li style="margin-bottom:8px;"><strong>' + esc(r.name) + ':</strong> ' + bn(r.remaining) + ' ' + DAYS_LEFT +
          ' <span style="color:#64748b;font-size:12px;">(' + USED + ' ' + bn(r.used) + ' / ' + TOTAL + ' ' + bn(r.allocated) + ')</span></li>',
      )
      .join('');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f5f5f5; padding: 20px;">
        <div style="background: #1e293b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">Leave Balance ${year}</h2>
        </div>
        <div style="background: white; padding: 20px; border-radius: 0 0 8px 8px;">
          <p>${DEAR} ${esc(fullName)},</p>
          <p>${YOUR_CURRENT} Leave Balance:</p>
          <ul style="padding-left: 20px; line-height: 1.6;">${items}</ul>
          <p>${PLEASE_PLAN}</p>
          <br />
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3001'}/employee/leave" style="background: #3b82f6; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">View My Leaves</a>
        </div>
      </div>
    `;

    await this.email.sendEmail(user.email, '[TechLink Assist] Your Leave Balance ' + year, html);

    try {
      await this.audit.log({
        tenantId,
        userId: admin.userId,
        userEmail: admin.email,
        action: 'LEAVE_BALANCE_REMINDER_SENT',
        entity: 'LeaveBalance',
        entityId: user.id,
        changes: { employeeId: user.id, year },
      } as any);
    } catch (e: any) {
      // audit failure must not block the reminder
    }

    return { message: 'Reminder email sent to ' + user.email, email: user.email };
  }}
