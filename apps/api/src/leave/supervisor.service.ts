import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailService } from '../email/email.service';
import { LeaveAccessService } from './leave-access.service';
import { AttendanceService } from '../attendance/attendance.service';
import { LeaveBalanceService } from './leave-balance.service';

function ymdOf(d: any): string {
  return new Date(d).toISOString().slice(0, 10);
}

function esc(s: any): string {
  return String(s === undefined || s === null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

@Injectable()
export class SupervisorService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private notifications: NotificationsService,
    private mailer: EmailService,
    private access: LeaveAccessService,
    private attendance: AttendanceService,
    private balances: LeaveBalanceService,
  ) {}

  // enableLeaveNotifications = false  ->  no leave notifications at all
  private async safeNotify(tenantId: string, userId: string, title: string, message: string, link: string) {
    try {
      const s = await this.prisma.attendanceSetting.findUnique({ where: { tenantId } });
      if (s && s.enableLeaveNotifications === false) return;
      await this.notifications.create(tenantId, userId, { type: 'SYSTEM', title, message, link });
    } catch (e: any) {
      console.error('Supervisor notification failed:', e);
    }
  }

  private async safeMail(tenantId: string, to: string, subject: string, html: string) {
    try {
      if (!to) return;
      await this.mailer.sendTenantEmail({ tenantId, to, subject, html });
    } catch (e: any) {
      console.error('Supervisor email failed:', e);
    }
  }

  private validEmail(v: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  }

  // ---------------- Who am I? (drives the sidebar) ----------------
  async myAccess(tenantId: string, user: any) {
    const owner = await this.access.ownerId(tenantId);
    const isOwner = !!owner && owner === user.userId;
    const u = await this.prisma.user.findUnique({ where: { id: user.userId }, select: { permissions: true } });
    let permissions: any = [];
    if (u && u.permissions === 'ALL') permissions = 'ALL';
    else if (u && Array.isArray(u.permissions)) permissions = u.permissions;
    if (user.role === 'SUPER_ADMIN' || isOwner) permissions = 'ALL';
    const sups = await this.mySupervisors(tenantId, user);
    const canApproveLeave = await this.access.canApprove({ ...user, tenantId });
    return {
      userId: user.userId,
      role: user.role,
      isOwner,
      isSupervisor: sups.length > 0,
      canApproveLeave,
      permissions,
    };
  }

  // ---------------- Admin: manage supervisors ----------------
  async list(tenantId: string) {
    return this.prisma.supervisor.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, email: true, createdAt: true },
    });
  }

  async create(tenantId: string, user: any, data: any) {
    const name = String(data && data.name ? data.name : '').trim();
    const email = String(data && data.email ? data.email : '').trim().toLowerCase();
    if (!name) throw new BadRequestException('Supervisor name is required');
    if (name.length > 80) throw new BadRequestException('Name is too long (max 80 characters)');
    if (!this.validEmail(email)) throw new BadRequestException('A valid email is required');

    let created: any;
    try {
      created = await this.prisma.supervisor.create({ data: { tenantId, name, email } });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new BadRequestException('A supervisor with this email already exists');
      throw e;
    }
    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'SUPERVISOR_CREATED',
      entity: 'Supervisor',
      entityId: created.id,
      changes: { name, email },
    });
    return created;
  }

  async remove(tenantId: string, user: any, id: string) {
    const s = await this.prisma.supervisor.findFirst({ where: { id, tenantId } });
    if (!s) throw new NotFoundException('Supervisor not found');
    await this.prisma.supervisor.delete({ where: { id } });
    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'SUPERVISOR_DELETED',
      entity: 'Supervisor',
      entityId: id,
      changes: { name: s.name, email: s.email },
    });
    return { message: 'Supervisor deleted' };
  }

  // ---------------- Supervisor: own approvals ----------------
  private async mySupervisors(tenantId: string, user: any) {
    return this.prisma.supervisor.findMany({
      where: { tenantId, email: { equals: String(user.email || ''), mode: 'insensitive' } },
      select: { id: true, name: true, email: true },
    });
  }

  async myRequests(tenantId: string, user: any) {
    const sups = await this.mySupervisors(tenantId, user);
    if (sups.length === 0) return [];
    const rows = await this.prisma.leaveRequest.findMany({
      where: { tenantId, supervisorId: { in: sups.map((s) => s.id) } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const pols = await this.prisma.leavePolicy.findMany({ where: { tenantId }, select: { leaveType: true, name: true } });
    const names = new Map<string, string>();
    pols.forEach((p) => names.set(p.leaveType, p.name));
    const out: any[] = [];
    for (const r of rows) {
      let workingDays: number | undefined = undefined;
      try {
        const wd = await this.attendance.calculateWorkingDays(tenantId, r.userId, ymdOf(r.startDate), ymdOf(r.endDate));
        workingDays = r.isHalfDay ? 0.5 : wd.total;
      } catch (e: any) {}
      let balance: any = null;
      if (r.status === 'PENDING') {
        try {
          balance = await this.balances.snapshot(tenantId, r);
        } catch (e: any) {}
      }
      out.push({ ...r, leaveTypeName: names.get(r.leaveType) || r.leaveType, workingDays, balance });
    }
    return out;
  }

  private async findMine(tenantId: string, user: any, id: string) {
    const sups = await this.mySupervisors(tenantId, user);
    if (sups.length === 0) throw new ForbiddenException('You are not a supervisor');
    const leave = await this.prisma.leaveRequest.findFirst({
      where: { id, tenantId, supervisorId: { in: sups.map((s) => s.id) } },
    });
    if (!leave) throw new NotFoundException('Leave request not found');
    return { leave, supName: sups[0].name };
  }

  async approve(tenantId: string, user: any, id: string, note?: any) {
    const found = await this.findMine(tenantId, user, id);
    const leave = found.leave;
    if (leave.status !== 'PENDING') throw new BadRequestException('HR has already decided on this request');
    if (leave.supervisorStatus !== 'PENDING') throw new BadRequestException('You have already responded to this request');
    const cleanNote = String(note || '').trim().slice(0, 300);

    const updated = await this.prisma.leaveRequest.update({
      where: { id },
      data: { supervisorStatus: 'APPROVED', supervisorNote: cleanNote || null },
    });

    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'LEAVE_SUPERVISOR_APPROVED',
      entity: 'LeaveRequest',
      entityId: id,
      changes: { employeeId: leave.userId },
    });

    // Supervisor approve -> ONLY a notification to HR / Sub-Admin (approve_leave) + Company Owner.
    // No email to anyone. The employee is NOT told (status stays hidden / PENDING).
    const approvers = await this.access.approvers(tenantId);
    for (const h of approvers) {
      if (h.id === user.userId) continue;
      await this.safeNotify(
        tenantId,
        h.id,
        'Supervisor Approved Leave',
        found.supName + ' approved the leave of ' + leave.userName + ' (' + ymdOf(leave.startDate) + ' to ' + ymdOf(leave.endDate) + '). Final decision is with HR.',
        h.role === 'COMPANY_ADMIN' ? '/company/leave' : '/employee/leave-approvals',
      );
    }
    return updated;
  }

  async reject(tenantId: string, user: any, id: string, note?: any) {
    const found = await this.findMine(tenantId, user, id);
    const leave = found.leave;
    const why = String(note || '').trim().slice(0, 300);
    if (!why) throw new BadRequestException('Rejection reason is required');
    if (leave.status !== 'PENDING') throw new BadRequestException('HR has already decided on this request');
    if (leave.supervisorStatus !== 'PENDING') throw new BadRequestException('You have already responded to this request');

    const updated = await this.prisma.leaveRequest.update({
      where: { id },
      data: { supervisorStatus: 'REJECTED', supervisorNote: why },
    });

    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'LEAVE_SUPERVISOR_REJECTED',
      entity: 'LeaveRequest',
      entityId: id,
      changes: { employeeId: leave.userId, reason: why },
    });

    // Supervisor reject -> Employee gets Notification + Email (employee now sees REJECTED)
    await this.safeNotify(
      tenantId,
      leave.userId,
      'Leave Rejected',
      'Your leave (' + ymdOf(leave.startDate) + ' to ' + ymdOf(leave.endDate) + ') was rejected. Reason: ' + why,
      '/employee/leave',
    );

    const base = process.env.FRONTEND_URL || 'http://localhost:3001';
    const html =
      '<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; padding: 20px;">' +
      '<div style="background: #1e293b; color: #ffffff; padding: 16px 20px; border-radius: 8px 8px 0 0;"><h2 style="margin:0;">Leave rejected</h2></div>' +
      '<div style="background: #1e293b; color: #e2e8f0; padding: 20px; border-radius: 0 0 8px 8px;">' +
      '<p>Dates: ' + esc(ymdOf(leave.startDate)) + ' to ' + esc(ymdOf(leave.endDate)) + '</p>' +
      '<p>Reason: ' + esc(why) + '</p>' +
      '<p style="margin-top:16px;"><a href="' + base + '/employee/leave" style="background:#3b82f6;color:#ffffff;padding:10px 20px;text-decoration:none;border-radius:5px;display:inline-block;">Open My Leaves</a></p>' +
      '</div></div>';
    await this.safeMail(tenantId, leave.userEmail, '[TechLink Assist] Leave rejected', html);

    return updated;
  }
}