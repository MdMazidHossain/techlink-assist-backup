import { Injectable, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

// Created once for a company that has no service at all
const DEFAULT_SERVICES = [
  { name: 'New Laptop Request', description: 'Request a new or replacement laptop', category: 'Hardware', icon: '\u{1F4BB}', estimatedDays: 5 },
  { name: 'Monitor and Peripherals', description: 'Monitor, keyboard, mouse or headset', category: 'Hardware', icon: '\u{1F5A5}\uFE0F', estimatedDays: 3 },
  { name: 'Software Installation', description: 'Install or license a software application', category: 'Software', icon: '\u{1F4BF}', estimatedDays: 2 },
  { name: 'Email Account', description: 'Create or reset a company email account', category: 'Access', icon: '\u{1F4E7}', estimatedDays: 1 },
  { name: 'VPN Access', description: 'Remote access to the company network', category: 'Access', icon: '\u{1F510}', estimatedDays: 1 },
  { name: 'Password Reset', description: 'Reset a forgotten password', category: 'Access', icon: '\u{1F511}', estimatedDays: 1 },
  { name: 'New Employee Onboarding', description: 'Accounts, equipment and access for a new joiner', category: 'Onboarding', icon: '\u{1F44B}', estimatedDays: 3 },
  { name: 'Employee Offboarding', description: 'Remove access and collect equipment', category: 'Offboarding', icon: '\u{1F6AA}', estimatedDays: 2 },
];

@Injectable()
export class ServiceCatalogService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  // ---------- access helpers ----------
  private isAdmin(user: any): boolean {
    return user.role === 'COMPANY_ADMIN' || user.role === 'SUPER_ADMIN';
  }

  private async hasPermission(user: any, key: string): Promise<boolean> {
    if (this.isAdmin(user)) return true;
    const u = await this.prisma.user.findUnique({ where: { id: user.userId }, select: { permissions: true } });
    const perms: any[] = u && Array.isArray(u.permissions) ? (u.permissions as any[]) : [];
    return perms.indexOf(key) !== -1;
  }

  private async assertCan(user: any, key: string, message: string) {
    if (!(await this.hasPermission(user, key))) throw new ForbiddenException(message);
  }

  private async safeNotify(tenantId: string, userId: string, type: string, title: string, message: string, link: string) {
    try {
      await this.notifications.create(tenantId, userId, { type, title, message, link });
    } catch (e: any) {
      console.error('Service request notification failed:', e);
    }
  }

  // ---------- catalog ----------
  private async ensureDefaults(tenantId: string) {
    const count = await this.prisma.serviceCatalog.count({ where: { tenantId } });
    if (count > 0) return;
    await this.prisma.serviceCatalog.createMany({
      data: DEFAULT_SERVICES.map((s) => ({ tenantId, ...s })),
    });
  }

  async getCatalog(tenantId: string) {
    await this.ensureDefaults(tenantId);
    return this.prisma.serviceCatalog.findMany({
      where: { tenantId, isActive: true },
      orderBy: { category: 'asc' },
    });
  }

  private cleanItem(data: any, partial: boolean) {
    const out: any = {};
    if (!partial || data.name !== undefined) {
      const name = String(data && data.name ? data.name : '').trim();
      if (!name) throw new BadRequestException('Service name is required');
      out.name = name;
    }
    if (!partial || data.category !== undefined) {
      const category = String(data && data.category ? data.category : '').trim();
      if (!category) throw new BadRequestException('Category is required');
      out.category = category;
    }
    if (data && data.description !== undefined) out.description = data.description ? String(data.description) : null;
    if (data && data.icon !== undefined) out.icon = data.icon ? String(data.icon) : null;
    if (data && data.estimatedDays !== undefined) {
      const d = Number(data.estimatedDays);
      if (!Number.isInteger(d) || d < 1 || d > 365) throw new BadRequestException('Estimated days must be 1 to 365');
      out.estimatedDays = d;
    }
    if (data && data.isActive !== undefined) out.isActive = !!data.isActive;
    return out;
  }

  async createCatalogItem(tenantId: string, user: any, data: any) {
    await this.assertCan(user, 'manage_service_catalog', 'You are not allowed to manage the service catalog');
    return this.prisma.serviceCatalog.create({ data: { ...this.cleanItem(data || {}, false), tenantId } });
  }

  async updateCatalogItem(tenantId: string, user: any, id: string, data: any) {
    await this.assertCan(user, 'manage_service_catalog', 'You are not allowed to manage the service catalog');
    const item = await this.prisma.serviceCatalog.findFirst({ where: { id, tenantId } });
    if (!item) throw new NotFoundException('Service not found');
    return this.prisma.serviceCatalog.update({ where: { id }, data: this.cleanItem(data || {}, true) });
  }

  async deleteCatalogItem(tenantId: string, user: any, id: string) {
    await this.assertCan(user, 'manage_service_catalog', 'You are not allowed to manage the service catalog');
    const item = await this.prisma.serviceCatalog.findFirst({ where: { id, tenantId } });
    if (!item) throw new NotFoundException('Service not found');
    return this.prisma.serviceCatalog.update({ where: { id }, data: { isActive: false } });
  }

  // ---------- requests ----------
  async getRequests(tenantId: string, user: any) {
    const seeAll =
      this.isAdmin(user) ||
      (await this.hasPermission(user, 'approve_service')) ||
      (await this.hasPermission(user, 'manage_service_catalog'));

    const where: any = { tenantId };
    if (!seeAll) where.requestedById = user.userId;

    return this.prisma.serviceRequest.findMany({
      where,
      include: { catalog: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRequest(tenantId: string, user: any, data: any) {
    data = data || {};
    const catalog = await this.prisma.serviceCatalog.findFirst({
      where: { id: String(data.catalogId || ''), tenantId, isActive: true },
    });
    if (!catalog) throw new NotFoundException('Service not found');

    const reason = data.reason ? String(data.reason).trim() : '';
    const notes = data.notes ? String(data.notes).trim() : '';

    const me = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { firstName: true, lastName: true },
    });
    const requesterName = me ? (me.firstName + ' ' + me.lastName).trim() : String(user.email).split('@')[0];

    const ticketCount = await this.prisma.ticket.count({ where: { tenantId } });
    const ticketNumber = 'SR-' + Date.now() + '-' + (ticketCount + 1);
    const target = 'IT';
    const slaMinutes = 1440;

    const result = await this.prisma.$transaction(async (tx) => {
      const request = await tx.serviceRequest.create({
        data: {
          tenantId,
          catalogId: catalog.id,
          requestedById: user.userId,
          requestedByName: requesterName,
          requestedByEmail: user.email,
          reason: reason || null,
          notes: notes || null,
          status: 'PENDING',
        },
        include: { catalog: true },
      });

      const ticket = await tx.ticket.create({
        data: {
          tenantId,
          ticketNumber,
          subject: '[Service Request] ' + catalog.name,
          description:
            'Service Request: ' + catalog.name + '\n\nReason: ' + (reason || 'N/A') + '\nNotes: ' + (notes || 'N/A') + '\n\nRequested by: ' + user.email,
          priority: 'MEDIUM',
          category: catalog.category,
          target,
          createdById: user.userId,
          slaDeadline: new Date(Date.now() + slaMinutes * 60 * 1000),
        },
      });

      return { request, ticket };
    });

    const admins = await this.prisma.user.findMany({
      where: { tenantId, role: 'COMPANY_ADMIN', status: 'ACTIVE' },
      select: { id: true },
    });
    for (const admin of admins) {
      await this.safeNotify(tenantId, admin.id, 'TICKET_CREATED', 'New Service Request', requesterName + ' requested: ' + catalog.name, '/company/service-requests');
    }

    const techs = await this.prisma.user.findMany({
      where: { tenantId, role: 'TECHNICIAN', status: 'ACTIVE' },
      select: { id: true },
    });
    for (const tech of techs) {
      await this.safeNotify(tenantId, tech.id, 'TICKET_CREATED', 'New Service Request (IT)', requesterName + ' requested: ' + catalog.name, '/technician/tickets');
    }

    return {
      ...result.request,
      autoTicketId: result.ticket.id,
      autoTicketNumber: result.ticket.ticketNumber,
    };
  }

  private async getRequestOrFail(tenantId: string, id: string) {
    const r = await this.prisma.serviceRequest.findFirst({ where: { id, tenantId }, include: { catalog: true } });
    if (!r) throw new NotFoundException('Service request not found');
    return r;
  }

  async approveRequest(tenantId: string, requestId: string, user: any) {
    await this.assertCan(user, 'approve_service', 'You are not allowed to approve service requests');
    const r = await this.getRequestOrFail(tenantId, requestId);
    if (r.status !== 'PENDING') throw new BadRequestException('Only pending requests can be approved');

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: { status: 'APPROVED', approvedById: user.userId, approvedAt: new Date() },
      include: { catalog: true },
    });

    await this.safeNotify(
      tenantId,
      updated.requestedById,
      'TICKET_UPDATED',
      'Service Request Approved',
      'Your request for ' + (updated.catalog ? updated.catalog.name : 'a service') + ' was approved',
      '/employee/my-requests',
    );
    return updated;
  }

  async rejectRequest(tenantId: string, requestId: string, user: any, reason: string) {
    await this.assertCan(user, 'approve_service', 'You are not allowed to reject service requests');
    const why = String(reason || '').trim();
    if (!why) throw new BadRequestException('Rejection reason is required');
    const r = await this.getRequestOrFail(tenantId, requestId);
    if (r.status !== 'PENDING') throw new BadRequestException('Only pending requests can be rejected');

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: { status: 'REJECTED', rejectionReason: why },
      include: { catalog: true },
    });

    await this.safeNotify(
      tenantId,
      updated.requestedById,
      'TICKET_UPDATED',
      'Service Request Rejected',
      'Your request for ' + (updated.catalog ? updated.catalog.name : 'a service') + ' was rejected: ' + why,
      '/employee/my-requests',
    );
    return updated;
  }

  async updateStatus(tenantId: string, requestId: string, user: any, status: string) {
    await this.assertCan(user, 'approve_service', 'You are not allowed to update service requests');
    const next = String(status || '');
    if (next !== 'IN_PROGRESS' && next !== 'COMPLETED') throw new BadRequestException('Status must be IN_PROGRESS or COMPLETED');
    const r = await this.getRequestOrFail(tenantId, requestId);
    if (next === 'IN_PROGRESS' && r.status !== 'APPROVED') throw new BadRequestException('Only approved requests can be started');
    if (next === 'COMPLETED' && r.status !== 'IN_PROGRESS' && r.status !== 'APPROVED') {
      throw new BadRequestException('Only approved or in-progress requests can be completed');
    }

    const updated = await this.prisma.serviceRequest.update({
      where: { id: requestId },
      data: { status: next as any },
      include: { catalog: true },
    });

    await this.safeNotify(
      tenantId,
      updated.requestedById,
      'TICKET_UPDATED',
      next === 'COMPLETED' ? 'Service Request Completed' : 'Service Request In Progress',
      'Your request for ' + (updated.catalog ? updated.catalog.name : 'a service') + (next === 'COMPLETED' ? ' is completed' : ' is now in progress'),
      '/employee/my-requests',
    );
    return updated;
  }
}