import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AttendanceService } from '../attendance/attendance.service';
import { isValidDate, isValidTime, toLocal } from '../attendance/attendance.utils';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

@Injectable()
export class AttendanceRequestService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private notifications: NotificationsService,
    private attendance: AttendanceService,
  ) {}

  private async safeNotify(tenantId: string, userId: string, title: string, message: string, link: string) {
    try {
      await this.notifications.create(tenantId, userId, { type: 'SYSTEM', title, message, link });
    } catch (e: any) {
      console.error('Attendance request notification failed:', e);
    }
  }

  // ----- Employee: send a correction request -----
  async create(tenantId: string, user: any, data: any) {
    const date = String(data && data.date ? data.date : '').trim();
    if (!isValidDate(date)) throw new BadRequestException('Date must be YYYY-MM-DD');
    const today = await this.attendance.todayString(tenantId);
    if (date > today) throw new BadRequestException('You cannot request a correction for a future date');

    const clockIn = data && data.clockIn ? String(data.clockIn).trim() : '';
    const clockOut = data && data.clockOut ? String(data.clockOut).trim() : '';
    if (!clockIn && !clockOut) throw new BadRequestException('Enter the correct check-in time, check-out time, or both');
    if (clockIn && !isValidTime(clockIn)) throw new BadRequestException('Check-in time must be HH:MM');
    if (clockOut && !isValidTime(clockOut)) throw new BadRequestException('Check-out time must be HH:MM');

    const reason = String(data && data.reason ? data.reason : '').trim();
    if (!reason) throw new BadRequestException('Reason is required');
    if (reason.length > 300) throw new BadRequestException('Reason is too long (max 300 characters)');

    const dup = await this.prisma.attendanceCorrectionRequest.findFirst({
      where: { tenantId, userId: user.userId, date, status: 'PENDING' },
    });
    if (dup) throw new BadRequestException('You already have a pending request for this date');

    const me = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { firstName: true, lastName: true, email: true },
    });
    const name = me ? (me.firstName + ' ' + me.lastName).trim() : String(user.email);

    const created = await this.prisma.attendanceCorrectionRequest.create({
      data: {
        tenantId,
        userId: user.userId,
        userName: name,
        userEmail: me ? me.email : String(user.email),
        date,
        requestedClockIn: clockIn || null,
        requestedClockOut: clockOut || null,
        reason,
      },
    });

    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'ATTENDANCE_CORRECTION_REQUESTED',
      entity: 'AttendanceCorrectionRequest',
      entityId: created.id,
      changes: { date, clockIn: clockIn || null, clockOut: clockOut || null, reason },
    });

    const admins = await this.prisma.user.findMany({
      where: { tenantId, role: 'COMPANY_ADMIN', status: 'ACTIVE', id: { not: user.userId } },
      select: { id: true },
    });
    for (const a of admins) {
      await this.safeNotify(
        tenantId,
        a.id,
        'Attendance Correction Request',
        name + ' asked to correct attendance for ' + date,
        '/company/attendance-requests',
      );
    }
    return created;
  }

  async listMine(tenantId: string, userId: string) {
    return this.prisma.attendanceCorrectionRequest.findMany({
      where: { tenantId, userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async cancel(tenantId: string, id: string, user: any) {
    const r = await this.prisma.attendanceCorrectionRequest.findFirst({ where: { id, tenantId, userId: user.userId } });
    if (!r) throw new NotFoundException('Request not found');
    if (r.status !== 'PENDING') throw new BadRequestException('Only pending requests can be cancelled');
    return this.prisma.attendanceCorrectionRequest.update({ where: { id }, data: { status: 'CANCELLED' } });
  }

  // ----- Admin -----
  async listAll(tenantId: string, status?: string) {
    const where: any = { tenantId };
    if (status && ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].indexOf(status) !== -1) where.status = status;
    return this.prisma.attendanceCorrectionRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
  }

  async approve(tenantId: string, id: string, admin: any) {
    const r = await this.prisma.attendanceCorrectionRequest.findFirst({ where: { id, tenantId } });
    if (!r) throw new NotFoundException('Request not found');
    if (r.status !== 'PENDING') throw new BadRequestException('Only pending requests can be approved');

    let clockIn = r.requestedClockIn || '';
    let clockOut = r.requestedClockOut || '';
    if (!clockIn || !clockOut) {
      const att = await this.prisma.attendance.findUnique({ where: { userId_date: { userId: r.userId, date: r.date } } });
      if (att) {
        const settings = await this.attendance.getSettings(tenantId);
        const hm = (d: Date): string => {
          const l = toLocal(settings.timezoneOffsetMinutes, d);
          return pad2(l.getUTCHours()) + ':' + pad2(l.getUTCMinutes());
        };
        if (!clockIn) clockIn = hm(att.clockIn);
        if (!clockOut && att.clockOut) clockOut = hm(att.clockOut);
      }
    }

    // Same mechanism as the admin's manual Attendance Edit (also writes Audit Log + notifies the employee)
    await this.attendance.setEdit(tenantId, admin.userId, {
      userId: r.userId,
      date: r.date,
      status: 'PRESENT',
      clockIn: clockIn || null,
      clockOut: clockOut || null,
      note: ('Regularized: ' + r.reason).slice(0, 300),
    });

    const updated = await this.prisma.attendanceCorrectionRequest.update({
      where: { id },
      data: { status: 'APPROVED', reviewedById: admin.userId, reviewedAt: new Date() },
    });

    await this.audit.log({
      tenantId,
      userId: admin.userId,
      userEmail: admin.email,
      action: 'ATTENDANCE_CORRECTION_APPROVED',
      entity: 'AttendanceCorrectionRequest',
      entityId: id,
      changes: { employeeId: r.userId, date: r.date, clockIn: clockIn || null, clockOut: clockOut || null },
    });
    return updated;
  }

  async reject(tenantId: string, id: string, admin: any, note: any) {
    const why = String(note || '').trim();
    if (!why) throw new BadRequestException('Rejection reason is required');
    const r = await this.prisma.attendanceCorrectionRequest.findFirst({ where: { id, tenantId } });
    if (!r) throw new NotFoundException('Request not found');
    if (r.status !== 'PENDING') throw new BadRequestException('Only pending requests can be rejected');

    const updated = await this.prisma.attendanceCorrectionRequest.update({
      where: { id },
      data: { status: 'REJECTED', reviewedById: admin.userId, reviewedAt: new Date(), reviewNote: why.slice(0, 300) },
    });

    await this.audit.log({
      tenantId,
      userId: admin.userId,
      userEmail: admin.email,
      action: 'ATTENDANCE_CORRECTION_REJECTED',
      entity: 'AttendanceCorrectionRequest',
      entityId: id,
      changes: { employeeId: r.userId, date: r.date, reason: why },
    });

    await this.safeNotify(
      tenantId,
      r.userId,
      'Attendance Correction Rejected',
      'Your correction request for ' + r.date + ' was rejected. Reason: ' + why,
      '/employee/attendance',
    );
    return updated;
  }
}