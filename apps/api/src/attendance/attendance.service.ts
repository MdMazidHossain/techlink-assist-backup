import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  toLocal, ymd, minutesOfDay, parseHM, isValidMonth, isValidDate, isValidTime, daysOfMonth, weekdayOf,
} from './attendance.utils';

export type DayStatus =
  | 'PRESENT' | 'LATE' | 'ON_LEAVE' | 'UNPAID_LEAVE' | 'ABSENT' | 'HOLIDAY' | 'WEEKLY_OFF' | 'PENDING' | 'EXEMPT';

export interface EffectiveSchedule {
  workStartTime: string;
  workEndTime: string;
  gracePeriodMinutes: number;
  weeklyOffDays: number[];
  shiftName: string | null;
  isNight: boolean;
}

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function normDays(v: any, fallback: number[]): number[] {
  if (!Array.isArray(v)) return fallback;
  return v.map((x: any) => Number(x)).filter((x: number) => Number.isInteger(x) && x >= 0 && x <= 6);
}

function has(v: any): boolean {
  return v !== null && v !== undefined;
}

@Injectable()
export class AttendanceService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private notifications: NotificationsService,
  ) {}

  // ================= DEFAULT SETTINGS =================
  async getSettings(tenantId: string) {
    return this.prisma.attendanceSetting.upsert({
      where: { tenantId },
      update: {},
      create: { tenantId },
    });
  }

  async todayString(tenantId: string): Promise<string> {
    const s = await this.getSettings(tenantId);
    return ymd(toLocal(s.timezoneOffsetMinutes));
  }

  private cleanDays(v: any): number[] {
    if (!Array.isArray(v)) throw new BadRequestException('Weekly off days must be a list');
    const days: number[] = Array.from(new Set(v.map((x: any) => Number(x))));
    if (days.some((d: number) => !Number.isInteger(d) || d < 0 || d > 6)) {
      throw new BadRequestException('Weekly off days must be numbers 0 (Sunday) to 6 (Saturday)');
    }
    return days;
  }

  private cleanGrace(v: any): number {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 600) throw new BadRequestException('Grace period must be 0 to 600 minutes');
    return n;
  }

  async updateSettings(tenantId: string, data: any) {
    const update: any = {};

    if (data.workStartTime !== undefined) {
      if (!isValidTime(data.workStartTime)) throw new BadRequestException('Work start time must be HH:MM');
      update.workStartTime = data.workStartTime;
    }
    if (data.workEndTime !== undefined) {
      if (!isValidTime(data.workEndTime)) throw new BadRequestException('Work end time must be HH:MM');
      update.workEndTime = data.workEndTime;
    }
    if (data.weeklyOffDays !== undefined) update.weeklyOffDays = this.cleanDays(data.weeklyOffDays);
    if (data.gracePeriodMinutes !== undefined) update.gracePeriodMinutes = this.cleanGrace(data.gracePeriodMinutes);
    if (data.lateCountForAbsent !== undefined) {
      const n = Number(data.lateCountForAbsent);
      if (!Number.isInteger(n) || n < 0 || n > 31) throw new BadRequestException('Late count must be 0 to 31 (0 = never convert late to absent)');
      update.lateCountForAbsent = n;
    }
    if (data.defaultOvertimeRate !== undefined) {
      const rate = Number(data.defaultOvertimeRate);
      if (isNaN(rate) || rate < 0) throw new BadRequestException('Default overtime rate must be 0 or more');
      update.defaultOvertimeRate = rate;
    }
    if (data.allowEmployeeToViewLeaveBalance !== undefined) update.allowEmployeeToViewLeaveBalance = !!data.allowEmployeeToViewLeaveBalance;
    if (data.enableLeaveNotifications !== undefined) update.enableLeaveNotifications = !!data.enableLeaveNotifications;
    if (data.allowEmployeeToViewPayslip !== undefined) update.allowEmployeeToViewPayslip = !!data.allowEmployeeToViewPayslip;
    if (data.enableLateDeduction !== undefined) update.enableLateDeduction = !!data.enableLateDeduction;
    if (data.lateDeductionType !== undefined) {
      const lt = String(data.lateDeductionType);
      if (['PERCENT', 'DAYS', 'FIXED'].indexOf(lt) === -1) throw new BadRequestException('Late deduction type must be PERCENT, DAYS or FIXED');
      update.lateDeductionType = lt;
    }
    if (data.lateDeductionAmount !== undefined) {
      const amt = Number(data.lateDeductionAmount);
      if (isNaN(amt) || amt < 0 || amt > 1000000) throw new BadRequestException('Late deduction amount must be 0 or more');
      update.lateDeductionAmount = amt;
    }
    if (data.lateGraceMinutes !== undefined) {
      const g = Number(data.lateGraceMinutes);
      if (!Number.isInteger(g) || g < 0 || g > 600) throw new BadRequestException('Late grace must be 0 to 600 minutes');
      update.lateGraceMinutes = g;
    }
    if (data.lateLimitPerMonth !== undefined) {
      const l = Number(data.lateLimitPerMonth);
      if (!Number.isInteger(l) || l < 0 || l > 31) throw new BadRequestException('Late limit must be 0 to 31');
      update.lateLimitPerMonth = l;
    }
    if (data.enableAbsenceDeduction !== undefined) update.enableAbsenceDeduction = !!data.enableAbsenceDeduction;
    if (data.forgiveMissedCheckIn !== undefined) update.forgiveMissedCheckIn = !!data.forgiveMissedCheckIn;
    if (data.enableHalfDay !== undefined) update.enableHalfDay = !!data.enableHalfDay;
    if (data.halfDayHourThreshold !== undefined) {
      const hd = Number(data.halfDayHourThreshold);
      if (isNaN(hd) || hd <= 0 || hd > 24) throw new BadRequestException('Half-day hours must be more than 0 and at most 24');
      update.halfDayHourThreshold = hd;
    }
    if (data.timezoneOffsetMinutes !== undefined) {
      const n = Number(data.timezoneOffsetMinutes);
      if (!Number.isInteger(n) || n < -720 || n > 840) throw new BadRequestException('Timezone offset must be between -720 and 840 minutes');
      update.timezoneOffsetMinutes = n;
    }

    await this.getSettings(tenantId);
    return this.prisma.attendanceSetting.update({ where: { tenantId }, data: update });
  }

  // ================= SCHEDULE RESOLUTION =================
  // Priority per field: employee custom value > shift value > default settings
  private resolve(settings: any, emp: any): EffectiveSchedule {
    const shift = emp && emp.shift ? emp.shift : null;
    const globalOff = normDays(settings.weeklyOffDays, [5]);

    const start = emp && has(emp.workStartTime) ? emp.workStartTime
      : shift && has(shift.workStartTime) ? shift.workStartTime : settings.workStartTime;
    const end = emp && has(emp.workEndTime) ? emp.workEndTime
      : shift && has(shift.workEndTime) ? shift.workEndTime : settings.workEndTime;
    const grace = emp && has(emp.gracePeriodMinutes) ? emp.gracePeriodMinutes
      : shift && has(shift.gracePeriodMinutes) ? shift.gracePeriodMinutes : settings.gracePeriodMinutes;
    const off = emp && has(emp.weeklyOffDays) ? normDays(emp.weeklyOffDays, globalOff)
      : shift && has(shift.weeklyOffDays) ? normDays(shift.weeklyOffDays, globalOff) : globalOff;

    return {
      workStartTime: start,
      workEndTime: end,
      gracePeriodMinutes: grace,
      weeklyOffDays: off,
      shiftName: shift ? shift.name : null,
      isNight: parseHM(end) <= parseHM(start),
    };
  }

  private async getSchedule(settings: any, userId: string): Promise<EffectiveSchedule> {
    const emp = await this.prisma.employeeSchedule.findUnique({
      where: { userId },
      include: { shift: true },
    });
    return this.resolve(settings, emp);
  }

  // For night shifts, the early-morning hours (before shift end) belong to the previous day's shift
  private workDate(local: Date, sched: EffectiveSchedule): { date: string; nowMin: number } {
    const nowMin = minutesOfDay(local);
    const today = ymd(local);
    if (sched.isNight && nowMin < parseHM(sched.workEndTime)) {
      return { date: addDays(today, -1), nowMin };
    }
    return { date: today, nowMin };
  }

  // ================= SHIFTS =================
  async listShifts(tenantId: string) {
    return this.prisma.shift.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { schedules: true } } },
    });
  }

  private cleanShift(data: any) {
    const name = String(data && data.name ? data.name : '').trim();
    if (!name) throw new BadRequestException('Shift name is required');
    if (!isValidTime(data.workStartTime)) throw new BadRequestException('Start time must be HH:MM');
    if (!isValidTime(data.workEndTime)) throw new BadRequestException('End time must be HH:MM');
    return {
      name,
      workStartTime: data.workStartTime,
      workEndTime: data.workEndTime,
      gracePeriodMinutes: this.cleanGrace(has(data.gracePeriodMinutes) ? data.gracePeriodMinutes : 15),
      weeklyOffDays: this.cleanDays(has(data.weeklyOffDays) ? data.weeklyOffDays : []),
    };
  }

  async createShift(tenantId: string, data: any) {
    const clean = this.cleanShift(data);
    try {
      return await this.prisma.shift.create({ data: { tenantId, ...clean } });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new BadRequestException('A shift with this name already exists');
      throw e;
    }
  }

  async updateShift(tenantId: string, id: string, data: any) {
    const shift = await this.prisma.shift.findFirst({ where: { id, tenantId } });
    if (!shift) throw new NotFoundException('Shift not found');
    const clean = this.cleanShift(data);
    try {
      return await this.prisma.shift.update({ where: { id }, data: clean });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new BadRequestException('A shift with this name already exists');
      throw e;
    }
  }

  async deleteShift(tenantId: string, id: string) {
    const shift = await this.prisma.shift.findFirst({ where: { id, tenantId } });
    if (!shift) throw new NotFoundException('Shift not found');
    await this.prisma.shift.delete({ where: { id } });
    return { message: 'Shift deleted' };
  }

  // ================= EMPLOYEE SCHEDULES =================
  async listSchedules(tenantId: string) {
    const settings = await this.getSettings(tenantId);
    const users = await this.prisma.user.findMany({
      where: { tenantId, status: 'ACTIVE', role: { not: 'SUPER_ADMIN' } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        designation: { select: { name: true } },
      },
      orderBy: { firstName: 'asc' },
    });
    const schedules = await this.prisma.employeeSchedule.findMany({
      where: { tenantId },
      include: { shift: true },
    });
    const map = new Map<string, any>();
    schedules.forEach((s) => map.set(s.userId, s));

    return users.map((u) => {
      const s: any = map.get(u.id) || null;
      return {
        userId: u.id,
        name: u.firstName + ' ' + u.lastName,
        email: u.email,
        designation: u.designation ? u.designation.name : null,
        shiftId: s ? s.shiftId : null,
        custom: {
          workStartTime: s && has(s.workStartTime) ? s.workStartTime : null,
          workEndTime: s && has(s.workEndTime) ? s.workEndTime : null,
          gracePeriodMinutes: s && has(s.gracePeriodMinutes) ? s.gracePeriodMinutes : null,
          weeklyOffDays: s && Array.isArray(s.weeklyOffDays) ? s.weeklyOffDays : null,
        },
        effective: this.resolve(settings, s),
      };
    });
  }

  async setSchedule(tenantId: string, userId: string, data: any) {
    const user = await this.prisma.user.findFirst({ where: { id: userId, tenantId } });
    if (!user) throw new NotFoundException('Employee not found');

    let shiftId: string | null = null;
    if (data && data.shiftId) {
      const sh = await this.prisma.shift.findFirst({ where: { id: data.shiftId, tenantId } });
      if (!sh) throw new BadRequestException('Shift not found');
      shiftId = sh.id;
    }

    let start: string | null = null;
    if (data && data.workStartTime) {
      if (!isValidTime(data.workStartTime)) throw new BadRequestException('Start time must be HH:MM');
      start = data.workStartTime;
    }
    let end: string | null = null;
    if (data && data.workEndTime) {
      if (!isValidTime(data.workEndTime)) throw new BadRequestException('End time must be HH:MM');
      end = data.workEndTime;
    }
    let grace: number | null = null;
    if (data && has(data.gracePeriodMinutes) && data.gracePeriodMinutes !== '') {
      grace = this.cleanGrace(data.gracePeriodMinutes);
    }
    let off: number[] | null = null;
    if (data && has(data.weeklyOffDays)) off = this.cleanDays(data.weeklyOffDays);

    const vals: any = {
      shiftId,
      workStartTime: start,
      workEndTime: end,
      gracePeriodMinutes: grace,
      weeklyOffDays: off === null ? Prisma.DbNull : off,
    };

    return this.prisma.employeeSchedule.upsert({
      where: { userId },
      update: vals,
      create: { tenantId, userId, ...vals },
    });
  }

  // ================= MANUAL EDIT (admin) =================
  async setEdit(tenantId: string, adminId: string, data: any) {
    const userId = String(data && data.userId ? data.userId : '');
    const date = String(data && data.date ? data.date : '');
    const status = String(data && data.status ? data.status : '');
    if (!isValidDate(date)) throw new BadRequestException('Date must be YYYY-MM-DD');
    if (['PRESENT', 'LATE', 'ABSENT', 'ON_LEAVE', 'UNPAID_LEAVE'].indexOf(status) === -1) {
      throw new BadRequestException('Invalid status');
    }
    const user = await this.prisma.user.findFirst({ where: { id: userId, tenantId } });
    if (!user) throw new NotFoundException('Employee not found');

    const settings = await this.getSettings(tenantId);
    const offset = settings.timezoneOffsetMinutes;
    const toInstant = (day: string, hm: string): Date => {
      const dp = day.split('-');
      const tp = hm.split(':');
      return new Date(
        Date.UTC(parseInt(dp[0], 10), parseInt(dp[1], 10) - 1, parseInt(dp[2], 10), parseInt(tp[0], 10), parseInt(tp[1], 10)) - offset * 60000,
      );
    };

    let clockIn: Date | null = null;
    let clockOut: Date | null = null;
    if (data.clockIn) {
      if (!isValidTime(data.clockIn)) throw new BadRequestException('Clock in must be HH:MM');
      clockIn = toInstant(date, data.clockIn);
    }
    if (data.clockOut) {
      if (!isValidTime(data.clockOut)) throw new BadRequestException('Clock out must be HH:MM');
      clockOut = toInstant(date, data.clockOut);
      if (clockIn && clockOut.getTime() <= clockIn.getTime()) clockOut = new Date(clockOut.getTime() + 86400000);
    }
    const note = data.note ? String(data.note).slice(0, 300) : null;
    const vals = { status, clockIn, clockOut, note, editedById: adminId };

    const savedEdit = await this.prisma.attendanceEdit.upsert({
      where: { userId_date: { userId, date } },
      update: vals,
      create: { tenantId, userId, date, ...vals },
    });

    await this.audit.log({
      tenantId,
      userId: adminId,
      action: 'ATTENDANCE_UPDATED',
      entity: 'AttendanceEdit',
      entityId: savedEdit.id,
      changes: { employeeId: userId, date, status, note },
    });

    if (userId !== adminId) {
      try {
        await this.notifications.create(tenantId, userId, {
          type: 'SYSTEM',
          title: 'Attendance Updated',
          message: 'Your attendance for ' + date + ' was updated to ' + status + ' by admin.',
          link: '/employee/attendance',
        });
      } catch (e: any) {
        console.error('Attendance edit notification failed:', e);
      }
    }

    return savedEdit;
  }

  async deleteEdit(tenantId: string, userId: string, date: string, adminId?: string) {
    const existing = await this.prisma.attendanceEdit.findFirst({ where: { tenantId, userId, date } });
    if (!existing) throw new NotFoundException('No manual edit found for this day');
    await this.prisma.attendanceEdit.delete({ where: { id: existing.id } });
    await this.audit.log({
      tenantId,
      userId: adminId || null,
      action: 'ATTENDANCE_EDIT_REMOVED',
      entity: 'AttendanceEdit',
      entityId: existing.id,
      changes: { employeeId: userId, date, previousStatus: existing.status },
    });
    return { message: 'Manual edit removed' };
  }

  // ================= LEAVE SYNC + LATE NOTIFICATION =================
  // When a leave is approved, store each leave day as an AttendanceEdit (ON_LEAVE / UNPAID_LEAVE).
  // Skips weekly off days, holidays, days with a real clock-in and days the admin already edited.
  async syncLeaveToAttendance(tenantId: string, leave: any, approverId: string) {
    const settings = await this.getSettings(tenantId);
    const sched = await this.getSchedule(settings, leave.userId);
    const startStr = new Date(leave.startDate).toISOString().slice(0, 10);
    const endStr = new Date(leave.endDate).toISOString().slice(0, 10);
    if (!isValidDate(startStr) || !isValidDate(endStr) || endStr < startStr) {
      return { created: 0, skipped: 0 };
    }

    const leavePol = await this.prisma.leavePolicy.findFirst({ where: { tenantId, leaveType: leave.leaveType } });
    const status = (leavePol ? !leavePol.isPaid : leave.leaveType === 'UNPAID') ? 'UNPAID_LEAVE' : 'ON_LEAVE';
    const note = 'Approved leave (' + leave.leaveType + ')';

    const holidays = await this.prisma.holiday.findMany({
      where: { tenantId, date: { gte: startStr, lte: endStr } },
    });
    const edits = await this.prisma.attendanceEdit.findMany({
      where: { tenantId, userId: leave.userId, date: { gte: startStr, lte: endStr } },
    });
    const atts = await this.prisma.attendance.findMany({
      where: { tenantId, userId: leave.userId, date: { gte: startStr, lte: endStr } },
    });
    const holidaySet = new Set<string>(holidays.map((h) => h.date));
    const editSet = new Set<string>(edits.map((e) => e.date));
    const attSet = new Set<string>(atts.map((a) => a.date));

    let created = 0;
    let skipped = 0;
    let day = startStr;
    let guard = 0;
    while (day <= endStr && guard < 400) {
      guard++;
      if (sched.weeklyOffDays.includes(weekdayOf(day)) || holidaySet.has(day) || editSet.has(day) || attSet.has(day)) {
        skipped++;
      } else {
        try {
          await this.prisma.attendanceEdit.create({
            data: { tenantId, userId: leave.userId, date: day, status, note, editedById: approverId },
          });
          created++;
        } catch (e: any) {
          if (e && e.code === 'P2002') skipped++;
          else throw e;
        }
      }
      day = addDays(day, 1);
    }
    return { created, skipped };
  }

  // Working days of an approved leave, grouped by year: not a weekly off day, not a holiday,
  // and not already covered by another approved leave of the same employee.
  async countLeaveWorkingDays(tenantId: string, leave: any): Promise<Record<string, number>> {
    const out: Record<string, number> = {};
    const settings = await this.getSettings(tenantId);
    const sched = await this.getSchedule(settings, leave.userId);
    const startStr = new Date(leave.startDate).toISOString().slice(0, 10);
    const endStr = new Date(leave.endDate).toISOString().slice(0, 10);
    if (!isValidDate(startStr) || !isValidDate(endStr) || endStr < startStr) return out;

    const holidays = await this.prisma.holiday.findMany({
      where: { tenantId, date: { gte: startStr, lte: endStr } },
    });
    const holidaySet = new Set<string>(holidays.map((h) => h.date));

    const others = await this.prisma.leaveRequest.findMany({
      where: {
        tenantId,
        userId: leave.userId,
        status: 'APPROVED',
        id: { not: leave.id },
        startDate: { lte: new Date(endStr + 'T00:00:00Z') },
        endDate: { gte: new Date(startStr + 'T00:00:00Z') },
      },
    });
    const ranges = others.map((o) => ({
      s: new Date(o.startDate).toISOString().slice(0, 10),
      e: new Date(o.endDate).toISOString().slice(0, 10),
    }));

    let day = startStr;
    let guard = 0;
    while (day <= endStr && guard < 400) {
      guard++;
      const isOff = sched.weeklyOffDays.includes(weekdayOf(day));
      const isHoliday = holidaySet.has(day);
      const covered = ranges.some((r) => r.s <= day && r.e >= day);
      if (!isOff && !isHoliday && !covered) {
        const y = day.slice(0, 4);
        out[y] = (out[y] || 0) + 1;
      }
      day = addDays(day, 1);
    }
    return out;
  }
  // Working days between two dates (inclusive, YYYY-MM-DD).
  // Removes the employee's weekly off days (own schedule > shift > default settings) and holidays.
  async calculateWorkingDays(tenantId: string, userId: string, startStr: string, endStr: string) {
    const result = {
      total: 0,
      calendarDays: 0,
      weeklyOffCount: 0,
      holidayCount: 0,
      byYear: {} as Record<string, number>,
    };
    if (!isValidDate(startStr) || !isValidDate(endStr) || endStr < startStr) return result;

    const settings = await this.getSettings(tenantId);
    const sched = await this.getSchedule(settings, userId);
    const holidays = await this.prisma.holiday.findMany({
      where: { tenantId, date: { gte: startStr, lte: endStr } },
    });
    const holidaySet = new Set<string>(holidays.map((h) => h.date));

    let day = startStr;
    let guard = 0;
    while (day <= endStr && guard < 400) {
      guard++;
      result.calendarDays++;
      if (sched.weeklyOffDays.includes(weekdayOf(day))) {
        result.weeklyOffCount++;
      } else if (holidaySet.has(day)) {
        result.holidayCount++;
      } else {
        result.total++;
        const y = day.slice(0, 4);
        result.byYear[y] = (result.byYear[y] || 0) + 1;
      }
      day = addDays(day, 1);
    }
    return result;
  }
  private async notifyLate(tenantId: string, userId: string, date: string, lateMinutes: number) {
    try {
      const emp = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { firstName: true, lastName: true },
      });
      const name = emp ? emp.firstName + ' ' + emp.lastName : 'An employee';

      await this.notifications.create(tenantId, userId, {
        type: 'SYSTEM',
        title: 'Late Clock-in',
        message: 'You clocked in ' + lateMinutes + ' minutes late today (' + date + ').',
        link: '/employee/attendance',
      });

      const admins = await this.prisma.user.findMany({
        where: { tenantId, role: 'COMPANY_ADMIN', status: 'ACTIVE', id: { not: userId } },
        select: { id: true },
      });
      for (const a of admins) {
        await this.notifications.create(tenantId, a.id, {
          type: 'SYSTEM',
          title: 'Late Attendance',
          message: name + ' clocked in ' + lateMinutes + ' minutes late (' + date + ').',
          link: '/company/attendance',
        });
      }
    } catch (e: any) {
      console.error('Late notification failed:', e);
    }
  }

  // ================= HOLIDAYS =================
  async listHolidays(tenantId: string, year?: string) {
    const where: any = { tenantId };
    if (year && /^\d{4}$/.test(year)) where.date = { startsWith: year };
    return this.prisma.holiday.findMany({ where, orderBy: { date: 'asc' } });
  }

  async createHoliday(tenantId: string, data: any) {
    const name = String(data && data.name ? data.name : '').trim();
    const date = String(data && data.date ? data.date : '').trim();
    if (!name) throw new BadRequestException('Holiday name is required');
    if (!isValidDate(date)) throw new BadRequestException('Date must be YYYY-MM-DD');
    const existing = await this.prisma.holiday.findUnique({ where: { tenantId_date: { tenantId, date } } });
    if (existing) throw new BadRequestException('A holiday already exists on this date');
    return this.prisma.holiday.create({ data: { tenantId, name, date } });
  }

  async deleteHoliday(tenantId: string, id: string) {
    const h = await this.prisma.holiday.findFirst({ where: { id, tenantId } });
    if (!h) throw new NotFoundException('Holiday not found');
    await this.prisma.holiday.delete({ where: { id } });
    return { message: 'Holiday deleted' };
  }

  // Optional GPS location sent by the browser with clock in / clock out
  private locFields(prefix: 'clockIn' | 'clockOut', loc: any): any {
    const out: any = {};
    if (!loc || typeof loc !== 'object') return out;
    const isNum = (v: any) => v !== null && v !== undefined && v !== '' && isFinite(Number(v));
    if (isNum(loc.lat) && isNum(loc.lng)) {
      const lat = Number(loc.lat);
      const lng = Number(loc.lng);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        out[prefix + 'Lat'] = lat;
        out[prefix + 'Lng'] = lng;
      }
    }
    if (typeof loc.address === 'string' && loc.address.trim()) {
      out[prefix + 'Location'] = loc.address.trim().slice(0, 300);
    }
    return out;
  }

  // ================= CLOCK IN / OUT =================
  async getToday(tenantId: string, userId: string) {
    const settings = await this.getSettings(tenantId);
    const sched = await this.getSchedule(settings, userId);
    const local = toLocal(settings.timezoneOffsetMinutes);
    const { date } = this.workDate(local, sched);

    const attendance = await this.prisma.attendance.findUnique({ where: { userId_date: { userId, date } } });
    const holiday = await this.prisma.holiday.findUnique({ where: { tenantId_date: { tenantId, date } } });
    return {
      date,
      attendance,
      isWeeklyOff: sched.weeklyOffDays.includes(weekdayOf(date)),
      holiday: holiday ? holiday.name : null,
      settings: {
        workStartTime: sched.workStartTime,
        workEndTime: sched.workEndTime,
        gracePeriodMinutes: sched.gracePeriodMinutes,
        shiftName: sched.shiftName,
        isNight: sched.isNight,
      },
    };
  }

  async clockIn(tenantId: string, userId: string, loc?: any) {
    const settings = await this.getSettings(tenantId);
    const sched = await this.getSchedule(settings, userId);
    const now = new Date();
    const local = toLocal(settings.timezoneOffsetMinutes, now);
    const todayStr = ymd(local);
    const { date, nowMin } = this.workDate(local, sched);

    const existing = await this.prisma.attendance.findUnique({ where: { userId_date: { userId, date } } });
    if (existing) throw new BadRequestException('You have already clocked in for this shift');

    const isOff = sched.weeklyOffDays.includes(weekdayOf(date));
    const holiday = await this.prisma.holiday.findUnique({ where: { tenantId_date: { tenantId, date } } });

    const startMin = parseHM(sched.workStartTime);
    let sinceStart = nowMin - startMin;
    if (date !== todayStr) sinceStart += 1440;

    let isLate = false;
    let lateMinutes = 0;
    // employees exempt from Check-In/Check-Out are never marked late
    const me = await this.prisma.user.findUnique({ where: { id: userId }, select: { exemptFromAttendance: true } });
    if (!me?.exemptFromAttendance && !isOff && !holiday && sinceStart > sched.gracePeriodMinutes) {
      isLate = true;
      lateMinutes = sinceStart;
    }

    try {
      const createdAtt = await this.prisma.attendance.create({
        data: { tenantId, userId, date, clockIn: now, isLate, lateMinutes, ...this.locFields('clockIn', loc) },
      });
      if (isLate) await this.notifyLate(tenantId, userId, date, lateMinutes);
      return createdAtt;
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new BadRequestException('You have already clocked in for this shift');
      throw e;
    }
  }

  async clockOut(tenantId: string, userId: string, loc?: any) {
    const settings = await this.getSettings(tenantId);
    const sched = await this.getSchedule(settings, userId);
    const now = new Date();
    const todayStr = ymd(toLocal(settings.timezoneOffsetMinutes, now));

    const dates = [todayStr];
    if (sched.isNight) dates.push(addDays(todayStr, -1));

    const recs = await this.prisma.attendance.findMany({
      where: { userId, date: { in: dates } },
      orderBy: { clockIn: 'desc' },
    });
    if (recs.length === 0) throw new BadRequestException('Please clock in first');
    const open = recs.find((r) => !r.clockOut);
    if (!open) throw new BadRequestException('You have already clocked out');

    const worked = Math.max(0, Math.round((now.getTime() - open.clockIn.getTime()) / 60000));
    return this.prisma.attendance.update({
      where: { id: open.id },
      data: { clockOut: now, workedMinutes: worked, ...this.locFields('clockOut', loc) },
    });
  }

  // ================= MONTH DATA (core) =================
  async getMonthData(tenantId: string, month: string, onlyUserId?: string) {
    if (!isValidMonth(month)) throw new BadRequestException('Month must be in YYYY-MM format');

    const settings = await this.getSettings(tenantId);
    const globalOff = normDays(settings.weeklyOffDays, [5]);
    const days = daysOfMonth(month);
    const first = days[0];
    const last = days[days.length - 1];
    const today = ymd(toLocal(settings.timezoneOffsetMinutes));

    const userWhere: any = { tenantId, status: 'ACTIVE', role: { not: 'SUPER_ADMIN' } };
    if (onlyUserId) userWhere.id = onlyUserId;

    const users = await this.prisma.user.findMany({
      where: userWhere,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        exemptFromAttendance: true,
        designation: { select: { name: true } },
        department: { select: { name: true } },
      },
      orderBy: { firstName: 'asc' },
    });
    const userIds = users.map((u) => u.id);

    const holidays = await this.prisma.holiday.findMany({
      where: { tenantId, date: { gte: first, lte: last } },
    });
    const attendances = await this.prisma.attendance.findMany({
      where: { tenantId, userId: { in: userIds }, date: { gte: first, lte: last } },
    });
    const leaves = await this.prisma.leaveRequest.findMany({
      where: {
        tenantId,
        userId: { in: userIds },
        status: 'APPROVED',
        isHalfDay: false,
        startDate: { lte: new Date(last + 'T23:59:59Z') },
        endDate: { gte: new Date(first + 'T00:00:00Z') },
      },
    });
    const schedules = await this.prisma.employeeSchedule.findMany({
      where: { tenantId, userId: { in: userIds } },
      include: { shift: true },
    });

    const edits = await this.prisma.attendanceEdit.findMany({
      where: { tenantId, userId: { in: userIds }, date: { gte: first, lte: last } },
    });
    const editByUser = new Map<string, Map<string, any>>();
    edits.forEach((e) => {
      if (!editByUser.has(e.userId)) editByUser.set(e.userId, new Map<string, any>());
      editByUser.get(e.userId)!.set(e.date, e);
    });

    const holidayMap = new Map<string, string>();
    holidays.forEach((h) => holidayMap.set(h.date, h.name));

    const schedMap = new Map<string, any>();
    schedules.forEach((s) => schedMap.set(s.userId, s));

    const attByUser = new Map<string, Map<string, any>>();
    attendances.forEach((a) => {
      if (!attByUser.has(a.userId)) attByUser.set(a.userId, new Map<string, any>());
      attByUser.get(a.userId)!.set(a.date, a);
    });

    const leaveByUser = new Map<string, any[]>();
    leaves.forEach((l) => {
      if (!leaveByUser.has(l.userId)) leaveByUser.set(l.userId, []);
      leaveByUser.get(l.userId)!.push({
        s: l.startDate.toISOString().slice(0, 10),
        e: l.endDate.toISOString().slice(0, 10),
        type: l.leaveType,
      });
    });

    const defaultWorkingDays = days.filter((d) => !globalOff.includes(weekdayOf(d)) && !holidayMap.has(d)).length;

    const rows = users.map((u) => {
      const sched = this.resolve(settings, schedMap.get(u.id) || null);
      const off = sched.weeklyOffDays;
      const attMap = attByUser.get(u.id) || new Map<string, any>();
      const editMap = editByUser.get(u.id) || new Map<string, any>();
      const userLeaves = leaveByUser.get(u.id) || [];
      const summary = { present: 0, late: 0, onLeave: 0, unpaidLeave: 0, absent: 0, holidays: 0, weeklyOff: 0, exempt: 0 };
      const userWorkingDays = days.filter((d) => !off.includes(weekdayOf(d)) && !holidayMap.has(d)).length;

      const dayRows = days.map((d) => {
        let status: DayStatus;
        const att = attMap.get(d);
        const ed = editMap.get(d);

        // Exempt employees: weekly off, holiday and approved leave stay as they are,
        // every other day up to today is "Exempt" (never present, late or absent)
        const onApprovedLeave = userLeaves.some((x: any) => x.s <= d && x.e >= d);
        const editedLeave = !!ed && (ed.status === 'ON_LEAVE' || ed.status === 'UNPAID_LEAVE');
        const isRestDay = !ed && (off.includes(weekdayOf(d)) || holidayMap.has(d));
        const isLeaveDay = editedLeave || (!ed && !att && onApprovedLeave);

        if (u.exemptFromAttendance && d <= today && !isRestDay && !isLeaveDay) {
          status = 'EXEMPT';
          summary.exempt++;
        } else if (ed) {
          if (ed.status === 'ABSENT') {
            status = 'ABSENT';
            summary.absent++;
          } else if (ed.status === 'ON_LEAVE') {
            status = 'ON_LEAVE';
            summary.onLeave++;
          } else if (ed.status === 'UNPAID_LEAVE') {
            status = 'UNPAID_LEAVE';
            summary.unpaidLeave++;
          } else if (ed.status === 'LATE') {
            status = 'LATE';
            summary.present++;
            summary.late++;
          } else {
            status = 'PRESENT';
            summary.present++;
          }
        } else if (off.includes(weekdayOf(d))) {
          status = 'WEEKLY_OFF';
          summary.weeklyOff++;
        } else if (holidayMap.has(d)) {
          status = 'HOLIDAY';
          summary.holidays++;
        } else if (att) {
          status = att.isLate ? 'LATE' : 'PRESENT';
          summary.present++;
          if (att.isLate) summary.late++;
        } else {
          const lv = userLeaves.find((x: any) => x.s <= d && x.e >= d);
          if (lv) {
            if (lv.type === 'UNPAID') {
              status = 'UNPAID_LEAVE';
              summary.unpaidLeave++;
            } else {
              status = 'ON_LEAVE';
              summary.onLeave++;
            }
          } else if (d < today) {
            status = 'ABSENT';
            summary.absent++;
          } else {
            status = 'PENDING';
          }
        }

        return {
          date: d,
          status,
          clockIn: ed && ed.clockIn ? ed.clockIn : (att ? att.clockIn : null),
          clockOut: ed && ed.clockOut ? ed.clockOut : (att ? att.clockOut : null),
          lateMinutes: att && status !== 'EXEMPT' ? att.lateMinutes : 0,
          workedMinutes: ed && ed.clockIn && ed.clockOut ? Math.max(0, Math.round((new Date(ed.clockOut).getTime() - new Date(ed.clockIn).getTime()) / 60000)) : (att ? att.workedMinutes : 0),
          edited: !!ed,
          note: ed ? ed.note : null,
          clockInLocation: att ? att.clockInLocation : null,
          clockOutLocation: att ? att.clockOutLocation : null,
          clockInLat: att ? att.clockInLat : null,
          clockInLng: att ? att.clockInLng : null,
          clockOutLat: att ? att.clockOutLat : null,
          clockOutLng: att ? att.clockOutLng : null,
        };
      });

      return {
        userId: u.id,
        name: u.firstName + ' ' + u.lastName,
        email: u.email,
        designation: u.designation ? u.designation.name : null,
        department: u.department ? u.department.name : null,
        shiftName: sched.shiftName,
        totalWorkingDays: userWorkingDays,
        exemptFromAttendance: u.exemptFromAttendance,
        summary,
        days: dayRows,
      };
    });

    return {
      month,
      today,
      totalWorkingDays: defaultWorkingDays,
      weeklyOffDays: globalOff,
      holidays: holidays.map((h) => ({ id: h.id, date: h.date, name: h.name })),
      users: rows,
    };
  }

  // ================= REPORTS =================
  async getDailyReport(tenantId: string, date?: string, search?: string, statusFilter?: string) {
    const d = date || (await this.todayString(tenantId));
    if (!isValidDate(d)) throw new BadRequestException('Date must be YYYY-MM-DD');

    const data = await this.getMonthData(tenantId, d.slice(0, 7));
    const rows = data.users.map((u) => {
      const day: any = u.days.find((x) => x.date === d);
      return {
        userId: u.userId,
        name: u.name,
        email: u.email,
        designation: u.designation,
        department: u.department,
        shiftName: u.shiftName,
        status: day ? day.status : 'PENDING',
        clockIn: day ? day.clockIn : null,
        clockOut: day ? day.clockOut : null,
        lateMinutes: day ? day.lateMinutes : 0,
        workedMinutes: day ? day.workedMinutes : 0,
        edited: day ? !!day.edited : false,
        note: day ? day.note : null,
        clockInLocation: day ? day.clockInLocation : null,
        clockOutLocation: day ? day.clockOutLocation : null,
        clockInLat: day ? day.clockInLat : null,
        clockInLng: day ? day.clockInLng : null,
        clockOutLat: day ? day.clockOutLat : null,
        clockOutLng: day ? day.clockOutLng : null,
      };
    });

    const counts = {
      present: rows.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length,
      late: rows.filter((r) => r.status === 'LATE').length,
      absent: rows.filter((r) => r.status === 'ABSENT').length,
      onLeave: rows.filter((r) => r.status === 'ON_LEAVE' || r.status === 'UNPAID_LEAVE').length,
      offOrHoliday: rows.filter((r) => r.status === 'WEEKLY_OFF' || r.status === 'HOLIDAY').length,
    };

    return { date: d, counts, rows: this.filterReportRows(rows, search, statusFilter) };
  }

  private filterReportRows<T extends { name: string; email: string }>(rows: T[], search?: string, status?: string): T[] {
    const tokens = String(search || '').toLowerCase().split(/\s+/).filter(Boolean);
    const st = String(status || '').trim().toUpperCase();
    return rows.filter((r: any) => {
      if (st && st !== 'ALL' && r.status !== st) return false;
      if (tokens.length === 0) return true;
      const hay = (String(r.name || '') + ' ' + String(r.email || '')).toLowerCase();
      return tokens.every((t) => hay.indexOf(t) !== -1);
    });
  }

  async getMonthlyReport(tenantId: string, month?: string, search?: string) {
    const m = month || (await this.todayString(tenantId)).slice(0, 7);
    const data = await this.getMonthData(tenantId, m);
    return {
      month: data.month,
      totalWorkingDays: data.totalWorkingDays,
      holidays: data.holidays,
      users: this.filterReportRows(data.users, search).map((u) => ({
        userId: u.userId,
        name: u.name,
        email: u.email,
        designation: u.designation,
        department: u.department,
        shiftName: u.shiftName,
        totalWorkingDays: u.totalWorkingDays,
        exemptFromAttendance: u.exemptFromAttendance,
        summary: u.summary,
      })),
    };
  }

  // Full month detail for ONE employee (used by "View Details" in the Monthly Report)
  async getEmployeeMonth(tenantId: string, userId: string, month?: string, year?: string) {
    let m = String(month || '').trim();
    if (/^\d{1,2}$/.test(m)) {
      const y = /^\d{4}$/.test(String(year || '')) ? String(year) : (await this.todayString(tenantId)).slice(0, 4);
      m = y + '-' + m.padStart(2, '0');
    }
    if (!m) m = (await this.todayString(tenantId)).slice(0, 7);
    if (!isValidMonth(m)) throw new BadRequestException('Use month=MM&year=YYYY or month=YYYY-MM');

    const data = await this.getMonthData(tenantId, m, userId);
    const u: any = data.users[0];
    if (!u) throw new NotFoundException('Employee not found in this company');
    return {
      month: m,
      employee: {
        userId: u.userId,
        name: u.name,
        email: u.email,
        designation: u.designation,
        department: u.department,
        shiftName: u.shiftName,
      },
      totalWorkingDays: u.totalWorkingDays,
      summary: u.summary,
      days: u.days,
    };
  }

  async getMyMonth(tenantId: string, userId: string, month?: string) {
    const m = month || (await this.todayString(tenantId)).slice(0, 7);
    const data = await this.getMonthData(tenantId, m, userId);
    const me = data.users[0];
    return {
      month: m,
      totalWorkingDays: me ? me.totalWorkingDays : data.totalWorkingDays,
      holidays: data.holidays,
      summary: me ? me.summary : null,
      days: me ? me.days : [],
    };
  }
}