import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailService } from '../email/email.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class TicketsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private emailService: EmailService,
    private auditService: AuditService,
  ) {}

  private readonly slaTimes: Record<string, number> = {
    URGENT: 60, HIGH: 240, MEDIUM: 1440, LOW: 4320,
  };

  async findAll(
    tenantId: string,
    userId: string,
    role: string,
    filters: { createdByMe?: boolean; assignedToMe?: boolean; search?: string; status?: string; priority?: string; target?: string } = {},
  ) {
    const where: any = { tenantId };

    if (filters.createdByMe) {
      // "My Requests": tickets this user created
      where.createdById = userId;
    } else if (filters.assignedToMe) {
      // "Assigned to Me": tickets assigned to this user by someone else
      where.assignedToId = userId;
      where.NOT = { createdById: userId };
    } else if (role === 'TECHNICIAN') {
      where.OR = [
        { target: 'IT', assignedToId: userId },
        { target: 'IT', assignedToId: null },
      ];
    } else if (role === 'EMPLOYEE') {
      where.OR = [
        { createdById: userId },
        { assignedToId: userId },
      ];
    }

    const andList: any[] = [];
    const searchTokens = String(filters.search || '').trim().split(/\s+/).filter(Boolean).slice(0, 6);
    for (const tok of searchTokens) {
      andList.push({
        OR: [
          { ticketNumber: { contains: tok, mode: 'insensitive' } },
          { subject: { contains: tok, mode: 'insensitive' } },
          {
            createdBy: {
              is: {
                OR: [
                  { firstName: { contains: tok, mode: 'insensitive' } },
                  { lastName: { contains: tok, mode: 'insensitive' } },
                  { email: { contains: tok, mode: 'insensitive' } },
                ],
              },
            },
          },
        ],
      });
    }
    if (andList.length > 0) where.AND = andList;
    const stF = String(filters.status || '').trim().toUpperCase();
    if (['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(stF)) where.status = stF;
    const prF = String(filters.priority || '').trim().toUpperCase();
    if (['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(prF)) where.priority = prF;
    const tgF = String(filters.target || '').trim();
    if (tgF) where.target = { equals: tgF, mode: 'insensitive' };

    const tickets = await this.prisma.ticket.findMany({
      where,
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
        _count: { select: { comments: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return tickets.map((t) => this.addSLA(t));
  }

  async listDepartments(tenantId: string) {
    return this.prisma.department.findMany({
      where: { tenantId },
      select: { id: true, name: true, description: true },
      orderBy: { name: 'asc' },
    });
  }

  // departmentId = 'all' returns every active user of the company
  async getDepartmentMembers(tenantId: string, departmentId: string, requesterId: string) {
    const where: any = { tenantId, status: 'ACTIVE', id: { not: requesterId } };
    if (departmentId !== 'all') where.departmentId = departmentId;
    return this.prisma.user.findMany({
      where,
      select: {
        id: true, firstName: true, lastName: true, role: true,
        department: { select: { name: true } },
      },
      orderBy: { firstName: 'asc' },
    });
  }

  private addSLA(t: any) {
    const slaMinutes = t.customSlaHours ? t.customSlaHours * 60 : (this.slaTimes[t.priority] || 1440);
    const createdAt = new Date(t.createdAt);
    const deadline = new Date(createdAt.getTime() + slaMinutes * 60 * 1000);
    const now = new Date();
    const remainingMs = deadline.getTime() - now.getTime();
    const remainingMinutes = Math.floor(remainingMs / 60000);
    const isBreached = remainingMs < 0;

    return {
      ...t,
      sla: {
        deadline: deadline.toISOString(),
        slaMinutes,
        remainingMinutes,
        isBreached,
        percentage: Math.max(0, Math.min(100, ((slaMinutes - remainingMinutes) / slaMinutes) * 100)),
      },
    };
  }

  async findOne(tenantId: string, id: string, requester?: { userId: string; role: string }) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id, tenantId },
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
        comments: {
          include: { user: { select: { id: true, firstName: true, lastName: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!ticket) throw new NotFoundException('Ticket not found');

    // Employees may only open tickets they created or that are assigned to them
    if (
      requester &&
      requester.role === 'EMPLOYEE' &&
      ticket.createdById !== requester.userId &&
      ticket.assignedToId !== requester.userId
    ) {
      throw new ForbiddenException('You do not have access to this ticket');
    }

    return this.addSLA(ticket);
  }

  async create(tenantId: string, userId: string, data: any) {
    const count = await this.prisma.ticket.count({ where: { tenantId } });
    const ticketNumber = `TKT-${Date.now()}-${count + 1}`;
    // Admin created this for an employee: the creator stays the admin,
    // and the employee receives it as an assigned task (Assigned to Me tab).
    const isForOther = !!data.createdForEmployeeId && data.createdForEmployeeId !== userId;
    const createdById = userId;
    const assignedToId: string | null = data.assignedToId || (isForOther ? data.createdForEmployeeId : null);
    const slaMinutes = data.customSlaHours ? data.customSlaHours * 60 : (this.slaTimes[data.priority || 'MEDIUM'] || 1440);

    // Department chosen from Organization > Departments (employee portal)
    let deptRecord: { id: string; name: string } | null = null;
    if (data.departmentId) {
      deptRecord = await this.prisma.department.findFirst({
        where: { id: data.departmentId, tenantId },
        select: { id: true, name: true },
      });
      if (!deptRecord) throw new BadRequestException('Selected department not found');
    }
    if (assignedToId) {
      const assigneeOk = await this.prisma.user.findFirst({
        where: { id: assignedToId, tenantId },
        select: { id: true },
      });
      if (!assigneeOk) throw new BadRequestException('Selected employee not found');
    }
    const targetValue = deptRecord
      ? deptRecord.name
      : (['IT', 'HR', 'ADMIN', 'SALES'].includes(data.target) ? data.target : 'IT');

    const ticket = await this.prisma.ticket.create({
      data: {
        tenantId, ticketNumber,
        subject: data.subject,
        description: data.description,
        priority: data.priority || 'MEDIUM',
        category: data.category || 'General',
        target: targetValue,
        createdById,
        assignedToId,
        customSlaHours: data.customSlaHours || null,
        slaDeadline: new Date(Date.now() + slaMinutes * 60 * 1000),
      },
      include: { createdBy: { select: { id: true, firstName: true, lastName: true, email: true, role: true } } },
    });

    const creator = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true, email: true, role: true },
    });

    if (createdById !== userId) {
      const recipient = await this.prisma.user.findUnique({ where: { id: createdById } });
      if (recipient) {
        await this.notifications.create(tenantId, createdById, {
          type: 'TICKET_CREATED',
          title: 'New Task Assigned to You',
          message: `${creator?.firstName} ${creator?.lastName} created: ${ticket.subject}`,
          link: recipient.role === 'EMPLOYEE' ? '/employee/tickets' : recipient.role === 'TECHNICIAN' ? '/technician/tickets' : '/company/tickets',
        });
      }
    }

    if (assignedToId && assignedToId !== userId) {
      const assigned = await this.prisma.user.findUnique({ where: { id: assignedToId } });
      if (assigned) {
        await this.notifications.create(tenantId, assignedToId, {
          type: 'TICKET_ASSIGNED',
          title: 'New Ticket Assigned',
          message: `${creator?.firstName} assigned: ${ticket.subject}`,
          link: assigned.role === 'EMPLOYEE' ? '/employee/tickets' : assigned.role === 'TECHNICIAN' ? '/technician/tickets' : '/company/tickets',
        });
      }
    }

    // ---- Department routing: notify department members + the assignee's department ----
    try {
      const deptIds = new Set<string>();
      if (deptRecord) deptIds.add(deptRecord.id);
      let assigneeInfo: { id: string; email: string; departmentId: string | null } | null = null;
      if (assignedToId) {
        assigneeInfo = await this.prisma.user.findFirst({
          where: { id: assignedToId, tenantId },
          select: { id: true, email: true, departmentId: true },
        });
        if (assigneeInfo?.departmentId) deptIds.add(assigneeInfo.departmentId);
      }

      if (deptIds.size > 0) {
        const skipIds = [userId];
        if (assignedToId) skipIds.push(assignedToId);
        const members = await this.prisma.user.findMany({
          where: {
            tenantId,
            status: 'ACTIVE',
            departmentId: { in: Array.from(deptIds) },
            id: { notIn: skipIds },
          },
          select: { id: true, email: true, role: true },
        });
        for (const m of members) {
          await this.notifications.create(tenantId, m.id, {
            type: 'TICKET_CREATED',
            title: `New ${ticket.target || 'IT'} Ticket`,
            message: `${creator?.firstName} ${creator?.lastName} sent: ${ticket.subject}`,
            link: m.role === 'EMPLOYEE' ? '/employee/tickets' : m.role === 'TECHNICIAN' ? '/technician/tickets' : '/company/tickets',
          });
          this.emailService.sendTicketAssignedEmail(m.email, ticket, tenantId, [creator?.firstName, creator?.lastName].filter(Boolean).join(' ') || undefined, creator?.email).catch(() => {});
        }
      }

      if (assigneeInfo && assigneeInfo.id !== userId) {
        this.emailService.sendTicketAssignedEmail(assigneeInfo.email, ticket, tenantId, [creator?.firstName, creator?.lastName].filter(Boolean).join(' ') || undefined, creator?.email).catch(() => {});
      }
    } catch (err) {
      console.error('Department notification failed:', err);
    }

    if (creator?.role !== 'COMPANY_ADMIN') {
      const admins = await this.prisma.user.findMany({ where: { tenantId, role: 'COMPANY_ADMIN' } });
      for (const admin of admins) {
        await this.notifications.create(tenantId, admin.id, {
          type: 'TICKET_CREATED',
          title: `New ${ticket.target || 'IT'} Ticket`,
          message: `${creator?.firstName} created: ${ticket.subject}`,
          link: '/company/tickets',
        });
      }
    }

    await this.auditService.log({
      tenantId, userId,
      action: 'TICKET_CREATED',
      entity: 'Ticket', entityId: ticket.id,
      changes: { subject: ticket.subject, priority: ticket.priority, target: ticket.target },
    });

    return ticket;
  }

  async assign(tenantId: string, id: string, assignedToId: string, assignedByUserId: string) {
    const existingTicket = await this.prisma.ticket.findFirst({ where: { id, tenantId }, select: { id: true } });
    if (!existingTicket) throw new NotFoundException('Ticket not found');
    const assigneeCheck = await this.prisma.user.findFirst({ where: { id: assignedToId, tenantId }, select: { id: true } });
    if (!assigneeCheck) throw new BadRequestException('Selected user not found');
    const ticket = await this.prisma.ticket.update({
      where: { id },
      data: { assignedToId, status: 'IN_PROGRESS' },
    });

    const assigner = await this.prisma.user.findUnique({
      where: { id: assignedByUserId },
      select: { firstName: true, lastName: true, email: true, role: true },
    });

    const assignedUser = await this.prisma.user.findUnique({
      where: { id: assignedToId },
      select: { firstName: true, lastName: true, email: true, role: true },
    });

    if (assignedUser && assignedToId !== assignedByUserId) {
      await this.notifications.create(tenantId, assignedToId, {
        type: 'TICKET_ASSIGNED',
        title: 'New Task Assigned',
        message: `${assigner?.firstName} ${assigner?.lastName} assigned: ${ticket.subject}`,
        link: assignedUser.role === 'EMPLOYEE' ? '/employee/tickets' : assignedUser.role === 'TECHNICIAN' ? '/technician/tickets' : '/company/tickets',
      });
      this.emailService.sendTicketAssignedEmail(assignedUser.email, ticket, tenantId, [assigner?.firstName, assigner?.lastName].filter(Boolean).join(' ') || undefined, assigner?.email).catch(() => {});
    }

    if (assigner?.role !== 'COMPANY_ADMIN') {
      const admins = await this.prisma.user.findMany({ where: { tenantId, role: 'COMPANY_ADMIN' } });
      for (const admin of admins) {
        if (admin.id === assignedByUserId) continue;
        await this.notifications.create(tenantId, admin.id, {
          type: 'TICKET_ASSIGNED',
          title: 'Task Assigned',
          message: `${assigner?.firstName} assigned "${ticket.subject}" to ${assignedUser?.firstName}`,
          link: '/company/tickets',
        });
      }
    }

    await this.auditService.log({
      tenantId, userId: assignedByUserId,
      action: 'TICKET_ASSIGNED',
      entity: 'Ticket', entityId: ticket.id,
      changes: { assignedTo: assignedUser?.email },
    });

    return ticket;
  }

  // UPDATED: Anyone can update status
  async updateStatus(tenantId: string, id: string, status: string, updatedByUserId: string) {
    if (!['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(status)) {
      throw new BadRequestException('Invalid status');
    }
    const ticket = await this.prisma.ticket.findFirst({ where: { id, tenantId } });
    if (!ticket) throw new NotFoundException('Ticket not found');

    const updater = await this.prisma.user.findUnique({
      where: { id: updatedByUserId },
      select: { firstName: true, lastName: true, email: true, role: true },
    });

    // Permission check: Only creator, assigned, or admin can update
    const canUpdate = 
      updater?.role === 'COMPANY_ADMIN' ||
      ticket.createdById === updatedByUserId ||
      ticket.assignedToId === updatedByUserId;

    if (!canUpdate) {
      throw new ForbiddenException('You do not have permission to update this ticket');
    }

    const data: any = { status };
    if (status === 'RESOLVED') data.resolvedAt = new Date();
    if (status === 'CLOSED') data.closedAt = new Date();

    const updated = await this.prisma.ticket.update({ where: { id }, data });

    // Notify all stakeholders
    const notifyUserIds = new Set<string>();
    if (ticket.createdById !== updatedByUserId) notifyUserIds.add(ticket.createdById);
    if (ticket.assignedToId && ticket.assignedToId !== updatedByUserId) notifyUserIds.add(ticket.assignedToId);

    // Add admins
    const admins = await this.prisma.user.findMany({ where: { tenantId, role: 'COMPANY_ADMIN' } });
    for (const admin of admins) {
      if (admin.id !== updatedByUserId) notifyUserIds.add(admin.id);
    }

    for (const notifyId of notifyUserIds) {
      const user = await this.prisma.user.findUnique({ where: { id: notifyId } });
      if (!user) continue;

      await this.notifications.create(tenantId, notifyId, {
        type: 'TICKET_UPDATED',
        title: `Ticket ${status}`,
        message: `${updater?.firstName} changed "${ticket.subject}" to ${status}`,
        link: user.role === 'EMPLOYEE' ? '/employee/tickets' : user.role === 'TECHNICIAN' ? '/technician/tickets' : '/company/tickets',
      });
    }

    await this.auditService.log({
      tenantId, userId: updatedByUserId,
      action: `TICKET_${status}`,
      entity: 'Ticket', entityId: ticket.id,
      changes: { status, previousStatus: ticket.status },
    });

    return updated;
  }

  async addComment(tenantId: string, ticketId: string, userId: string, message: string, isInternal: boolean) {
    const comment = await this.prisma.ticketComment.create({
      data: { ticketId, userId, message, isInternal },
      include: { user: { select: { id: true, firstName: true, lastName: true, role: true } } },
    });

    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { createdBy: true, assignedTo: true },
    });

    if (!ticket) return comment;

    const commenter = comment.user;
    const notifyUserIds = new Set<string>();

    if (ticket.createdById !== userId) notifyUserIds.add(ticket.createdById);
    if (ticket.assignedToId && ticket.assignedToId !== userId) notifyUserIds.add(ticket.assignedToId);

    if (commenter.role !== 'COMPANY_ADMIN') {
      const admins = await this.prisma.user.findMany({ where: { tenantId, role: 'COMPANY_ADMIN' } });
      for (const admin of admins) {
        if (admin.id !== userId) notifyUserIds.add(admin.id);
      }
    }

    for (const notifyId of notifyUserIds) {
      const user = await this.prisma.user.findUnique({ where: { id: notifyId } });
      if (!user) continue;

      await this.notifications.create(tenantId, notifyId, {
        type: 'TICKET_COMMENT',
        title: 'New Comment',
        message: `${commenter.firstName} commented on: ${ticket.subject}`,
        link: user.role === 'EMPLOYEE' ? '/employee/tickets' : user.role === 'TECHNICIAN' ? '/technician/tickets' : '/company/tickets',
      });
    }

    return comment;
  }

  async getTechnicians(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, role: 'TECHNICIAN', status: 'ACTIVE' },
      select: { id: true, firstName: true, lastName: true, email: true },
    });
  }

  async getDetailedStats(tenantId: string, userId: string, role: string) {
    const baseWhere: any = { tenantId };
    if (role === 'TECHNICIAN') baseWhere.assignedToId = userId;
    else if (role === 'EMPLOYEE') baseWhere.OR = [{ createdById: userId }, { assignedToId: userId }];

    const [total, open, inProgress, resolved, closed] = await Promise.all([
      this.prisma.ticket.count({ where: baseWhere }),
      this.prisma.ticket.count({ where: { ...baseWhere, status: 'OPEN' } }),
      this.prisma.ticket.count({ where: { ...baseWhere, status: 'IN_PROGRESS' } }),
      this.prisma.ticket.count({ where: { ...baseWhere, status: 'RESOLVED' } }),
      this.prisma.ticket.count({ where: { ...baseWhere, status: 'CLOSED' } }),
    ]);

    const resolvedTickets = await this.prisma.ticket.findMany({
      where: { ...baseWhere, status: { in: ['RESOLVED', 'CLOSED'] }, resolvedAt: { not: null } },
      select: { createdAt: true, resolvedAt: true },
    });

    let avgResolutionMinutes = 0;
    if (resolvedTickets.length > 0) {
      const totalMs = resolvedTickets.reduce((sum, t) => sum + (new Date(t.resolvedAt!).getTime() - new Date(t.createdAt).getTime()), 0);
      avgResolutionMinutes = Math.round(totalMs / resolvedTickets.length / 60000);
    }

    const allTickets = await this.prisma.ticket.findMany({
      where: baseWhere,
      select: { priority: true, createdAt: true, resolvedAt: true, status: true, customSlaHours: true },
    });

    let withinSla = 0;
    let slaTotal = 0;
    for (const t of allTickets) {
      if ((t.status === 'RESOLVED' || t.status === 'CLOSED') && t.resolvedAt) {
        const slaMin = t.customSlaHours ? t.customSlaHours * 60 : (this.slaTimes[t.priority] || 1440);
        const deadline = new Date(t.createdAt).getTime() + slaMin * 60000;
        slaTotal++;
        if (new Date(t.resolvedAt).getTime() <= deadline) withinSla++;
      }
    }
    const slaCompliance = slaTotal > 0 ? Math.round((withinSla / slaTotal) * 100) : 100;

    const weeklyTrend = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);
      const created = await this.prisma.ticket.count({ where: { ...baseWhere, createdAt: { gte: date, lt: nextDay } } });
      const resolved = await this.prisma.ticket.count({ where: { ...baseWhere, resolvedAt: { gte: date, lt: nextDay } } });
      weeklyTrend.push({ date: date.toISOString().split('T')[0], day: date.toLocaleDateString('en', { weekday: 'short' }), created, resolved });
    }

    const priorityCounts = await this.prisma.ticket.groupBy({ by: ['priority'], where: baseWhere, _count: true });

    return {
      total, open, inProgress, resolved, closed,
      avgResolutionMinutes, slaCompliance, weeklyTrend, priorityCounts,
    };
  }

  async getStats(tenantId: string, userId: string, role: string) {
    const where: any = { tenantId };
    if (role === 'TECHNICIAN') where.assignedToId = userId;
    else if (role === 'EMPLOYEE') where.OR = [{ createdById: userId }, { assignedToId: userId }];

    const [total, open, inProgress, resolved] = await Promise.all([
      this.prisma.ticket.count({ where }),
      this.prisma.ticket.count({ where: { ...where, status: 'OPEN' } }),
      this.prisma.ticket.count({ where: { ...where, status: 'IN_PROGRESS' } }),
      this.prisma.ticket.count({ where: { ...where, status: 'RESOLVED' } }),
    ]);
    return { total, open, inProgress, resolved };
  }
}
