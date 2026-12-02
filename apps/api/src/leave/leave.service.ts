import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AttendanceService } from '../attendance/attendance.service';
import { LeavePolicyService } from './leave-policy.service';
import { LeaveBalanceService } from './leave-balance.service';
import { EmailService } from '../email/email.service';
import { LeaveAccessService } from './leave-access.service';

function ymdOf(d: any): string {
  return new Date(d).toISOString().slice(0, 10);
}

function prettyType(code: string): string {
  return String(code || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

@Injectable()
export class LeaveService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private notifications: NotificationsService,
    private attendance: AttendanceService,
    private policies: LeavePolicyService,
    private balances: LeaveBalanceService,
    private mailer: EmailService,
    private access: LeaveAccessService,
  ) {}

  private async canApprove(user: any): Promise<boolean> {
    // Company Owner + users with the approve_leave permission (any role)
    return this.access.canApprove(user);
  }

  // enableLeaveNotifications = false  ->  no leave notifications at all
  private async safeNotify(tenantId: string, userId: string, title: string, message: string, link: string) {
    try {
      const s = await this.prisma.attendanceSetting.findUnique({ where: { tenantId } });
      if (s && s.enableLeaveNotifications === false) return;
      await this.notifications.create(tenantId, userId, { type: 'SYSTEM', title, message, link });
    } catch (e: any) {
      console.error('Leave notification failed:', e);
    }
  }

  private async typeName(tenantId: string, code: string): Promise<string> {
    const p = await this.prisma.leavePolicy.findFirst({ where: { tenantId, leaveType: code } });
    return p ? p.name : prettyType(code);
  }

  private async typeNames(tenantId: string): Promise<Map<string, string>> {
    await this.policies.ensureDefaults(tenantId);
    const rows = await this.prisma.leavePolicy.findMany({ where: { tenantId }, select: { leaveType: true, name: true } });
    const map = new Map<string, string>();
    rows.forEach((r) => map.set(r.leaveType, r.name));
    return map;
  }

  // ===== SUPERVISOR_FLOW_PATCHED: supervisor + HR notification / email helpers =====
  private escHtml(s: any): string {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private mailHtml(title: string, lines: string[], linkPath: string): string {
    const base = process.env.FRONTEND_URL || 'http://localhost:3001';
    const body = lines.map((l) => '<p style="margin:6px 0;">' + this.escHtml(l) + '</p>').join('');
    return (
      '<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; padding: 20px;">' +
      '<div style="background: #1e293b; color: #ffffff; padding: 16px 20px; border-radius: 8px 8px 0 0;"><h2 style="margin:0;">' + this.escHtml(title) + '</h2></div>' +
      '<div style="background: #1e293b; color: #e2e8f0; padding: 20px; border-radius: 0 0 8px 8px;">' + body +
      '<p style="margin-top:16px;"><a href="' + base + linkPath + '" style="background:#3b82f6;color:#ffffff;padding:10px 20px;text-decoration:none;border-radius:5px;display:inline-block;">Open</a></p>' +
      '</div></div>'
    );
  }

  private async safeMail(tenantId: string, to: string, subject: string, html: string, senderName?: string, senderEmail?: string) {
    try {
      if (!to) return;
      await this.mailer.sendTenantEmail({ tenantId, to, subject, html, senderName, senderEmail });
    } catch (e: any) {
      console.error('Leave email failed:', e);
    }
  }

  // Company Owner + everyone with the approve_leave permission
  private async hrUsers(tenantId: string) {
    return this.access.approvers(tenantId);
  }

  // Employee applied: Supervisor + HR get Email + Notification
  private async notifyNewLeave(tenantId: string, user: any, leave: any, typeName: string, supervisor: any) {
    const range = ymdOf(leave.startDate) + ' to ' + ymdOf(leave.endDate);
    const lines = [
      leave.userName + ' applied for ' + typeName,
      'Dates: ' + range,
      'Reason: ' + leave.reason,
    ];

    const hr = await this.hrUsers(tenantId);
    for (const h of hr) {
      if (h.id === user.userId) continue;
      const hrLink = h.role === 'COMPANY_ADMIN' ? '/company/leave' : '/employee/leave-approvals';
      await this.safeNotify(tenantId, h.id, 'New Leave Request', leave.userName + ' requested ' + typeName + ' (' + range + ')', hrLink);
      // The Company Owner is never emailed, only notified in the app
      if (!h.isOwner) {
        await this.safeMail(tenantId, h.email, 'New Leave Request', this.mailHtml('New Leave Request', lines, hrLink));
      }
    }

    if (supervisor) {
      const supUser = await this.prisma.user.findFirst({
        where: { tenantId, status: 'ACTIVE', email: { equals: supervisor.email, mode: 'insensitive' } },
        select: { id: true },
      });
      if (supUser && supUser.id !== user.userId) {
        await this.safeNotify(tenantId, supUser.id, 'Leave Approval Needed', leave.userName + ' requested ' + typeName + ' (' + range + ')', '/employee/supervisor-approvals');
      }
      const supHtml = this.mailHtml('Leave Approval Needed', lines, '/employee/supervisor-approvals');
      await this.safeMail(tenantId, supervisor.email, 'Leave Approval Needed', supHtml);
    }
  }

  // HR approve / reject: Employee gets Email (notification is sent separately)
  private async mailEmployee(tenantId: string, leave: any, typeName: string, outcome: string, note: string, senderName?: string, senderEmail?: string) {
    const approved = outcome === 'APPROVED';
    const range = ymdOf(leave.startDate) + ' to ' + ymdOf(leave.endDate);
    const lines: string[] = [
      approved ? 'Your leave has been approved.' : 'Your leave request was rejected.',
      'Type: ' + typeName,
      'Dates: ' + range,
    ];
    if (approved) {
    } else {
      if (note) lines.push('Reason: ' + note);
    }
    const html = this.mailHtml(approved ? 'Leave Approved' : 'Leave Rejected', lines, '/employee/leave');
    await this.safeMail(tenantId, leave.userEmail, 'Leave ' + (approved ? 'Approved' : 'Rejected'), html, senderName, senderEmail);
  }

  // Name of the person who approved / rejected (email sender name)
  private async approverName(userId: string): Promise<string | undefined> {
    try {
      const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { firstName: true, lastName: true } });
      const full = u ? (String(u.firstName || '') + ' ' + String(u.lastName || '')).trim() : '';
      return full || undefined;
    } catch (e: any) {
      return undefined;
    }
  }

  async getAll(tenantId: string, user: any, filters: { search?: string; status?: string; leaveType?: string } = {}) {
    const approver = await this.canApprove(user);
    const where: any = { tenantId };
    if (!approver) where.userId = user.userId;

    const s = String((filters && filters.search) || '').trim();
    if (s) {
      const pols = await this.prisma.leavePolicy.findMany({
        where: { tenantId, name: { contains: s, mode: 'insensitive' } },
        select: { leaveType: true },
      });
      const codes = pols.map((p) => p.leaveType);
      const or: any[] = [
        { userName: { contains: s, mode: 'insensitive' } },
        { userEmail: { contains: s, mode: 'insensitive' } },
        { leaveType: { contains: s, mode: 'insensitive' } },
      ];
      if (codes.length > 0) or.push({ leaveType: { in: codes } });
      where.AND = [{ OR: or }];
    }
    const st = String((filters && filters.status) || '').toUpperCase();
    if (st === 'PENDING' || st === 'APPROVED' || st === 'REJECTED') where.status = st;
    const lt = String((filters && filters.leaveType) || '').trim();
    if (lt) where.leaveType = lt;
    const rows = await this.prisma.leaveRequest.findMany({ where, include: { supervisor: true }, orderBy: { createdAt: 'desc' } });
    const names = await this.typeNames(tenantId);

    const out: any[] = [];
    for (const r of rows) {
      // WD_PATCHED
      let workingDays: number | undefined = undefined;
      try {
        const wd = await this.attendance.calculateWorkingDays(tenantId, r.userId, ymdOf(r.startDate), ymdOf(r.endDate));
        workingDays = r.isHalfDay ? 0.5 : wd.total;
      } catch (e: any) {}
      const item: any = { ...r, leaveTypeName: names.get(r.leaveType) || prettyType(r.leaveType), workingDays };
      if (!approver) {
        const supRej = r.status === 'PENDING' && (r as any).supervisorStatus === 'REJECTED';
        if (supRej) {
          item.status = 'REJECTED';
          item.rejectionReason = (r as any).supervisorNote || r.rejectionReason;
        }
        delete item.supervisor;
        delete item.supervisorId;
        delete item.supervisorStatus;
        delete item.supervisorNote;
      }
      if (approver && r.status === 'PENDING') {
        try {
          item.balance = await this.balances.snapshot(tenantId, r);
        } catch (e: any) {
          item.balance = null;
        }
      }
      out.push(item);
    }
    return out;
  }

  async getMine(tenantId: string, user: any) {
    const rows = await this.prisma.leaveRequest.findMany({
      where: { tenantId, userId: user.userId },
      include: { supervisor: true },
      orderBy: { createdAt: 'desc' },
    });
    const names = await this.typeNames(tenantId);
    const out: any[] = [];
    for (const r of rows) {
      let workingDays: number | undefined = undefined;
      try {
        const wd = await this.attendance.calculateWorkingDays(tenantId, user.userId, ymdOf(r.startDate), ymdOf(r.endDate));
        workingDays = r.isHalfDay ? 0.5 : wd.total;
      } catch (e: any) {
        workingDays = undefined;
      }
      const { supervisor, supervisorId, supervisorStatus, supervisorNote, ...rest } = r as any;
      // Supervisor Approve stays hidden (PENDING). Supervisor Reject is shown as REJECTED.
      const supRej = r.status === 'PENDING' && supervisorStatus === 'REJECTED';
      out.push({
        ...rest,
        status: supRej ? 'REJECTED' : r.status,
        rejectionReason: supRej ? (supervisorNote || r.rejectionReason) : r.rejectionReason,
        leaveTypeName: names.get(r.leaveType) || prettyType(r.leaveType),
        workingDays,
      });
    }
    return out;
  }

  // Live "Total: X days" in the leave request form
  async previewWorkingDays(tenantId: string, user: any, start?: string, end?: string) {
    const re = /^\d{4}-\d{2}-\d{2}$/;
    if (!start || !end || !re.test(start) || !re.test(end)) {
      throw new BadRequestException('start and end must be dates in YYYY-MM-DD format');
    }
    return this.attendance.calculateWorkingDays(tenantId, user.userId, start, end);
  }
  async create(tenantId: string, user: any, data: any) {
    await this.policies.ensureDefaults(tenantId);
    const leaveType = String(data && data.leaveType ? data.leaveType : '');
    const policy = await this.prisma.leavePolicy.findFirst({ where: { tenantId, leaveType, isActive: true } });
    if (!policy) throw new BadRequestException('Invalid leave type');

    const start = new Date(data.startDate);
    const isHalfDay = !!data && (data.isHalfDay === true || data.isHalfDay === 'true');
    const end = isHalfDay ? new Date(data.startDate) : new Date(data.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) throw new BadRequestException('Invalid dates');
    if (end.getTime() < start.getTime()) throw new BadRequestException('End date must be after start date');
    const reason = String(data.reason || '').trim();
    if (!reason) throw new BadRequestException('Reason is required');
    const wd = await this.attendance.calculateWorkingDays(tenantId, user.userId, ymdOf(start), ymdOf(end));
    if (wd.total <= 0) {
      throw new BadRequestException('The selected dates have no working days (only weekly off days or holidays)');
    }
    const overlap = await this.prisma.leaveRequest.findFirst({
      where: {
        tenantId,
        userId: user.userId,
        status: { in: ['PENDING', 'APPROVED'] },
        NOT: { status: 'PENDING', supervisorStatus: 'REJECTED' },
        startDate: { lte: end },
        endDate: { gte: start },
      },
    });
    if (overlap) {
      throw new BadRequestException(
        'You already have a pending or approved leave request that overlaps these dates (' + ymdOf(overlap.startDate) + ' to ' + ymdOf(overlap.endDate) + ')',
      );
    }

    // Supervisor: required only when the company has created supervisors
    const supCount = await this.prisma.supervisor.count({ where: { tenantId } });
    let supervisor: any = null;
    const supId = data && data.supervisorId ? String(data.supervisorId) : '';
    if (supId) {
      supervisor = await this.prisma.supervisor.findFirst({ where: { id: supId, tenantId } });
      if (!supervisor) throw new BadRequestException('Selected supervisor was not found');
    } else if (supCount > 0) {
      throw new BadRequestException('Please select a supervisor');
    }

    // NOTE: no balance check here on purpose. The admin decides on approval.
    const leave = await this.prisma.leaveRequest.create({
      data: {
        tenantId,
        userId: user.userId,
        userName: user.email.split('@')[0],
        userEmail: user.email,
        leaveType,
        startDate: start,
        endDate: end,
        isHalfDay,
        reason,
        supervisorId: supervisor ? supervisor.id : null,
        supervisorStatus: supervisor ? 'PENDING' : 'NONE',
      },
    });

    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'LEAVE_CREATED',
      entity: 'LeaveRequest',
      entityId: leave.id,
      changes: { leaveType, startDate: ymdOf(start), endDate: ymdOf(end) },
    });

    // Notifications and emails for new requests are sent by notifyNewLeave() below.

    await this.notifyNewLeave(tenantId, user, leave, policy.name, supervisor);

    return leave;
  }

  async approve(tenantId: string, id: string, user: any) {
    if (!(await this.canApprove(user))) throw new ForbiddenException('You are not allowed to approve leave');
    const leave = await this.prisma.leaveRequest.findFirst({ where: { id, tenantId } });
    if (!leave) throw new NotFoundException('Leave request not found');
    if (leave.status !== 'PENDING') throw new BadRequestException('Only pending requests can be approved');

    const updated = await this.prisma.leaveRequest.update({
      where: { id },
      data: { status: 'APPROVED', approvedById: user.userId, approvedAt: new Date(), hrStatus: 'APPROVED' },
    });

    let sync: any = null;
    try {
      if (!updated.isHalfDay) {
        sync = await this.attendance.syncLeaveToAttendance(tenantId, updated, user.userId);
      }
    } catch (e: any) {
      console.error('Leave to attendance sync failed:', e);
    }

    // Auto deduction from LeaveBalance (used / remaining)
    let deduction: any = null;
    try {
      const workDays = await this.attendance.calculateWorkingDays(tenantId, updated.userId, ymdOf(updated.startDate), ymdOf(updated.endDate));
      const byYear: Record<string, number> = updated.isHalfDay
        ? { [ymdOf(updated.startDate).slice(0, 4)]: 0.5 }
        : workDays.byYear;
      deduction = await this.balances.deductOnApproval(tenantId, updated, byYear);
    } catch (e: any) {
      console.error('Leave balance deduction failed:', e);
    }

    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'LEAVE_APPROVED',
      entity: 'LeaveRequest',
      entityId: id,
      changes: { employeeId: leave.userId, startDate: ymdOf(leave.startDate), endDate: ymdOf(leave.endDate), attendanceSync: sync, balanceDeduction: deduction },
    });

    const name = await this.typeName(tenantId, leave.leaveType);
    await this.safeNotify(
      tenantId,
      leave.userId,
      'Leave Approved',
      'Your ' + name + ' (' + ymdOf(leave.startDate) + ' to ' + ymdOf(leave.endDate) + ') was approved.',
      '/employee/leave',
    );

    await this.mailEmployee(tenantId, leave, name, 'APPROVED', '', await this.approverName(user.userId), user.email);

    return updated;
  }

  async reject(tenantId: string, id: string, user: any, reason: string) {
    if (!(await this.canApprove(user))) throw new ForbiddenException('You are not allowed to reject leave');
    const why = String(reason || '').trim();
    if (!why) throw new BadRequestException('Rejection reason is required');
    const leave = await this.prisma.leaveRequest.findFirst({ where: { id, tenantId } });
    if (!leave) throw new NotFoundException('Leave request not found');
    if (leave.status !== 'PENDING') throw new BadRequestException('Only pending requests can be rejected');

    const updated = await this.prisma.leaveRequest.update({
      where: { id },
      data: { status: 'REJECTED', approvedById: user.userId, rejectionReason: why, hrStatus: 'REJECTED', hrNote: why },
    });

    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'LEAVE_REJECTED',
      entity: 'LeaveRequest',
      entityId: id,
      changes: { employeeId: leave.userId, reason: why },
    });

    const name = await this.typeName(tenantId, leave.leaveType);
    await this.safeNotify(
      tenantId,
      leave.userId,
      'Leave Rejected',
      'Your ' + name + ' request was rejected. Reason: ' + why,
      '/employee/leave',
    );

    await this.mailEmployee(tenantId, leave, name, 'REJECTED', why, await this.approverName(user.userId), user.email);

    return updated;
  }
}