import { Injectable, ConflictException, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PLAN_TYPES, PRESET_MODULES, normalizeModules } from '../modules/modules.constants';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DEFAULT_BASE_PERMISSIONS } from '../auth/permissions.constants';
import * as bcrypt from 'bcrypt';

const TENANT_STATUSES = ['ACTIVE', 'SUSPENDED', 'TRIAL'];
const USER_ROLES = ['COMPANY_ADMIN', 'TECHNICIAN', 'EMPLOYEE'];
const USER_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUBDOMAIN_RX = /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/;
const RESERVED_SUBDOMAINS = ['platform'];

// passwordHash and mfaSecret are never returned
const SAFE_USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  status: true,
  tenantId: true,
  createdAt: true,
  lastLoginAt: true,
};

@Injectable()
export class SuperAdminService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // ================= HELPERS =================
  private str(v: any): string {
    return v === undefined || v === null ? '' : String(v).trim();
  }

  private cleanPassword(v: any): string {
    const pw = v === undefined || v === null ? '' : String(v);
    if (pw.length < 8) throw new BadRequestException('Password must be at least 8 characters');
    return pw;
  }

  private cleanEmail(v: any): string {
    const e = this.str(v);
    if (!e || !EMAIL_RX.test(e)) throw new BadRequestException('A valid email address is required');
    return e;
  }

  private cleanSubdomain(v: any): string {
    const s = this.str(v).toLowerCase();
    if (!s) throw new BadRequestException('Subdomain is required');
    if (!SUBDOMAIN_RX.test(s)) {
      throw new BadRequestException('Subdomain may only contain lowercase letters, numbers and hyphens (max 40 characters)');
    }
    if (RESERVED_SUBDOMAINS.indexOf(s) !== -1) throw new BadRequestException('This subdomain is reserved');
    return s;
  }

  // Login finds users by email only, so an email must be unique across ALL companies
  private async emailTaken(email: string, excludeUserId?: string): Promise<boolean> {
    const where: any = { email: { equals: email, mode: 'insensitive' } };
    if (excludeUserId) where.id = { not: excludeUserId };
    const found = await this.prisma.user.findFirst({ where, select: { id: true } });
    return !!found;
  }

  private async resolvePlan(v: any): Promise<string | null> {
    const id = this.str(v);
    if (!id) return null;
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { id } });
    if (!plan) throw new BadRequestException('Invalid subscription plan');
    return plan.id;
  }

  private async getTenantOrFail(id: string) {
    const t = await this.prisma.tenant.findUnique({ where: { id } });
    if (!t) throw new NotFoundException('Company not found');
    return t;
  }

  private assertNotPlatform(t: any) {
    if (t.subdomain === 'platform') throw new ForbiddenException('The platform company cannot be changed here');
  }

  private async isLastActiveAdmin(user: any): Promise<boolean> {
    if (user.role !== 'COMPANY_ADMIN') return false;
    const others = await this.prisma.user.count({
      where: { tenantId: user.tenantId, role: 'COMPANY_ADMIN', status: 'ACTIVE', id: { not: user.id } },
    });
    return others === 0;
  }

  // ================= COMPANIES =================
  async getAllTenants() {
    return this.prisma.tenant.findMany({
      where: { subdomain: { not: 'platform' } },
      include: {
        subscriptionPlan: true,
        _count: { select: { users: true, assets: true, tickets: true, devices: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getTenantDetails(id: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: {
        subscriptionPlan: true,
        _count: {
          select: {
            users: true, tickets: true, assets: true, devices: true,
            invoices: true, departments: true, leaveRequests: true, inventoryItems: true,
          },
        },
      },
    });
    if (!tenant) throw new NotFoundException('Company not found');

    const ticketStatuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
    const assetStatuses = ['IN_USE', 'IN_STORAGE', 'UNDER_MAINTENANCE', 'RETIRED'];
    const roles = ['COMPANY_ADMIN', 'TECHNICIAN', 'EMPLOYEE'];

    const ticketCounts = await Promise.all(
      ticketStatuses.map((s) => this.prisma.ticket.count({ where: { tenantId: id, status: s as any } })),
    );
    const assetCounts = await Promise.all(
      assetStatuses.map((s) => this.prisma.asset.count({ where: { tenantId: id, status: s as any } })),
    );
    const roleCounts = await Promise.all(
      roles.map((r) => this.prisma.user.count({ where: { tenantId: id, role: r as any } })),
    );

    const admin = await this.prisma.user.findFirst({
      where: { tenantId: id, role: 'COMPANY_ADMIN' },
      orderBy: { createdAt: 'asc' },
      select: SAFE_USER_SELECT,
    });
    const users = await this.prisma.user.findMany({
      where: { tenantId: id },
      select: SAFE_USER_SELECT,
      orderBy: { createdAt: 'asc' },
      take: 500,
    });

    const paidAgg = await this.prisma.invoice.aggregate({
      where: { tenantId: id, status: 'PAID' },
      _sum: { amount: true },
    });
    const paidInvoices = await this.prisma.invoice.count({ where: { tenantId: id, status: 'PAID' } });
    const pendingInvoices = await this.prisma.invoice.count({
      where: { tenantId: id, status: { in: ['PENDING', 'PENDING_VERIFICATION'] } },
    });
    const recentInvoices = await this.prisma.invoice.findMany({
      where: { tenantId: id },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: { id: true, invoiceNumber: true, amount: true, status: true, dueDate: true, paidAt: true, createdAt: true },
    });

    const ticketsByStatus: any = {};
    ticketStatuses.forEach((s, i) => { ticketsByStatus[s] = ticketCounts[i]; });
    const assetsByStatus: any = {};
    assetStatuses.forEach((s, i) => { assetsByStatus[s] = assetCounts[i]; });
    const usersByRole: any = {};
    roles.forEach((r, i) => { usersByRole[r] = roleCounts[i]; });

    return {
      tenant: {
        id: tenant.id,
        name: tenant.name,
        subdomain: tenant.subdomain,
        status: tenant.status,
        contactEmail: tenant.contactEmail,
        contactPhone: tenant.contactPhone,
        address: tenant.address,
        subscriptionPlanId: tenant.subscriptionPlanId,
        subscriptionEndsAt: tenant.subscriptionEndsAt,
        planType: (tenant as any).planType,
        enabledModules: (tenant as any).enabledModules,
        createdAt: tenant.createdAt,
        plan: tenant.subscriptionPlan
          ? {
              name: tenant.subscriptionPlan.name,
              price: tenant.subscriptionPlan.price,
              billingCycle: tenant.subscriptionPlan.billingCycle,
              maxUsers: tenant.subscriptionPlan.maxUsers,
              maxAssets: tenant.subscriptionPlan.maxAssets,
              maxDevices: tenant.subscriptionPlan.maxDevices,
            }
          : null,
      },
      admin,
      counts: tenant._count,
      usersByRole,
      ticketsByStatus,
      assetsByStatus,
      billing: {
        totalPaid: paidAgg._sum.amount || 0,
        paidInvoices,
        pendingInvoices,
        recent: recentInvoices,
      },
      users,
    };
  }

  // plan type + enabled modules (Super Admin "Access & Permissions")
  private moduleFields(data: any): any {
    const out: any = {};
    if (!data) return out;
    if (data.planType !== undefined && data.planType !== null && data.planType !== '') {
      const p = String(data.planType).trim();
      if (PLAN_TYPES.indexOf(p) === -1) throw new BadRequestException('Invalid plan type');
      out.planType = p;
    }
    if (data.enabledModules !== undefined) {
      if (!Array.isArray(data.enabledModules)) throw new BadRequestException('enabledModules must be a list');
      out.enabledModules = normalizeModules(data.enabledModules);
    } else if (out.planType && PRESET_MODULES[out.planType]) {
      out.enabledModules = PRESET_MODULES[out.planType].slice();
    }
    return out;
  }

  async createTenant(data: any, actor?: any) {
    const name = this.str(data && data.name);
    if (!name) throw new BadRequestException('Company name is required');
    const subdomain = this.cleanSubdomain(data && data.subdomain);
    const adminEmail = this.cleanEmail(data && data.adminEmail);
    const adminFirstName = this.str(data && data.adminFirstName);
    const adminLastName = this.str(data && data.adminLastName);
    if (!adminFirstName) throw new BadRequestException('Admin first name is required');
    if (!adminLastName) throw new BadRequestException('Admin last name is required');
    const password = this.cleanPassword(data && data.adminPassword);

    const existing = await this.prisma.tenant.findUnique({ where: { subdomain } });
    if (existing) throw new ConflictException('Subdomain already exists');
    if (await this.emailTaken(adminEmail)) {
      throw new ConflictException('This admin email is already used by another user');
    }

    const validPlanId = await this.resolvePlan(data && data.subscriptionPlanId);
    const passwordHash = await bcrypt.hash(password, 10);

    // Modules: what the Super Admin sent always wins. Otherwise the modules of the chosen plan are used.
    const moduleData: any = this.moduleFields(data);
    if (moduleData.enabledModules === undefined && validPlanId) {
      const pm = await this.modulesOfPlan(validPlanId);
      if (pm) {
        moduleData.enabledModules = pm;
        moduleData.planType = 'CUSTOM';
      }
    }

    let result: any;
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const tenant = await tx.tenant.create({
          data: {
            name,
            subdomain,
            status: 'ACTIVE',
            subscriptionPlanId: validPlanId,
            subscriptionEndsAt: validPlanId ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : null,
            ...moduleData,
          },
        });

        const admin = await tx.user.create({
          data: {
            tenantId: tenant.id,
            email: adminEmail,
            passwordHash,
            firstName: adminFirstName,
            lastName: adminLastName,
            role: 'COMPANY_ADMIN',
            status: 'ACTIVE',
          },
        });

        return { tenant, admin };
      });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('Subdomain or admin email already exists');
      throw e;
    }

    await this.audit.log({
      tenantId: result.tenant.id,
      userId: actor ? actor.userId : null,
      userEmail: actor ? actor.email : undefined,
      action: 'TENANT_CREATED',
      entity: 'Tenant',
      entityId: result.tenant.id,
      changes: { name, subdomain, adminEmail },
    });

    return {
      message: 'Company created successfully',
      tenant: result.tenant,
      admin: { id: result.admin.id, email: result.admin.email },
    };
  }

  async updateTenant(tenantId: string, data: any, actor?: any) {
    const tenant = await this.getTenantOrFail(tenantId);
    this.assertNotPlatform(tenant);
    data = data || {};

    const upd: any = {};
    const changed: string[] = [];

    if (data.name !== undefined) {
      const n = this.str(data.name);
      if (!n) throw new BadRequestException('Company name is required');
      if (n !== tenant.name) { upd.name = n; changed.push('name'); }
    }

    if (data.subdomain !== undefined) {
      const s = this.cleanSubdomain(data.subdomain);
      if (s !== tenant.subdomain) {
        const taken = await this.prisma.tenant.findUnique({ where: { subdomain: s } });
        if (taken) throw new ConflictException('Subdomain already exists');
        upd.subdomain = s;
        changed.push('subdomain');
      }
    }

    if (data.status !== undefined) {
      const st = this.str(data.status);
      if (TENANT_STATUSES.indexOf(st) === -1) throw new BadRequestException('Invalid status');
      if (st !== tenant.status) { upd.status = st; changed.push('status'); }
    }

    if (data.subscriptionPlanId !== undefined) {
      const planId = await this.resolvePlan(data.subscriptionPlanId);
      if (planId !== tenant.subscriptionPlanId) {
        upd.subscriptionPlanId = planId;
        changed.push('plan');
        if (planId && !tenant.subscriptionEndsAt && data.subscriptionEndsAt === undefined) {
          upd.subscriptionEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        }
      }
    }

    if (data.subscriptionEndsAt !== undefined) {
      if (data.subscriptionEndsAt === null || data.subscriptionEndsAt === '') {
        upd.subscriptionEndsAt = null;
      } else {
        const d = new Date(data.subscriptionEndsAt);
        if (isNaN(d.getTime())) throw new BadRequestException('Invalid subscription end date');
        upd.subscriptionEndsAt = d;
      }
      changed.push('subscriptionEndsAt');
    }

    if (data.planType !== undefined || data.enabledModules !== undefined) {
      const mf = this.moduleFields(data);
      if (mf.planType !== undefined && mf.planType !== (tenant as any).planType) { upd.planType = mf.planType; changed.push('planType'); }
      if (mf.enabledModules !== undefined) { upd.enabledModules = mf.enabledModules; changed.push('enabledModules'); }
    }

    // Company Admin (the oldest Company Admin of this company)
    let admin: any = null;
    let adminUpd: any = null;
    const newPassword = data.adminPassword === undefined || data.adminPassword === null ? '' : String(data.adminPassword);
    if (data.adminEmail !== undefined || newPassword !== '') {
      admin = await this.prisma.user.findFirst({
        where: { tenantId, role: 'COMPANY_ADMIN' },
        orderBy: { createdAt: 'asc' },
      });
      if (!admin) throw new BadRequestException('This company has no Company Admin user');
      adminUpd = {};
      if (data.adminEmail !== undefined) {
        const e = this.cleanEmail(data.adminEmail);
        if (e !== admin.email) {
          if (await this.emailTaken(e, admin.id)) throw new ConflictException('This admin email is already used by another user');
          adminUpd.email = e;
          changed.push('adminEmail');
        }
      }
      if (newPassword !== '') {
        adminUpd.passwordHash = await bcrypt.hash(this.cleanPassword(newPassword), 10);
        changed.push('adminPassword');
      }
      if (Object.keys(adminUpd).length === 0) adminUpd = null;
    }

    if (Object.keys(upd).length === 0 && !adminUpd) {
      return { message: 'Nothing to update', tenant };
    }

    let updated: any;
    try {
      updated = await this.prisma.$transaction(async (tx) => {
        const t = Object.keys(upd).length > 0 ? await tx.tenant.update({ where: { id: tenantId }, data: upd }) : tenant;
        if (adminUpd) await tx.user.update({ where: { id: admin.id }, data: adminUpd });
        return t;
      });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('Subdomain or email already exists');
      throw e;
    }

    await this.audit.log({
      tenantId,
      userId: actor ? actor.userId : null,
      userEmail: actor ? actor.email : undefined,
      action: 'TENANT_UPDATED',
      entity: 'Tenant',
      entityId: tenantId,
      changes: { changedFields: changed },
    });

    return { message: 'Company updated', tenant: updated };
  }

  async updateTenantStatus(tenantId: string, status: string, actor?: any) {
    const st = this.str(status);
    if (TENANT_STATUSES.indexOf(st) === -1) throw new BadRequestException('Invalid status');
    const tenant = await this.getTenantOrFail(tenantId);
    this.assertNotPlatform(tenant);

    const updated = await this.prisma.tenant.update({ where: { id: tenantId }, data: { status: st as any } });

    await this.audit.log({
      tenantId,
      userId: actor ? actor.userId : null,
      userEmail: actor ? actor.email : undefined,
      action: st === 'SUSPENDED' ? 'TENANT_SUSPENDED' : 'TENANT_STATUS_CHANGED',
      entity: 'Tenant',
      entityId: tenantId,
      changes: { from: tenant.status, to: st },
    });

    return updated;
  }

  async deleteTenant(tenantId: string, confirm: string, actor: any) {
    const tenant = await this.getTenantOrFail(tenantId);
    this.assertNotPlatform(tenant);
    if (actor && actor.tenantId === tenantId) throw new ForbiddenException('You cannot delete your own company');

    const superAdmins = await this.prisma.user.count({ where: { tenantId, role: 'SUPER_ADMIN' } });
    if (superAdmins > 0) throw new ForbiddenException('This company contains a Super Admin account and cannot be deleted');

    if (this.str(confirm) !== tenant.subdomain) {
      throw new BadRequestException('Type the company subdomain exactly to confirm deletion');
    }

    const userCount = await this.prisma.user.count({ where: { tenantId } });
    const ticketCount = await this.prisma.ticket.count({ where: { tenantId } });
    const assetCount = await this.prisma.asset.count({ where: { tenantId } });

    try {
      // ServiceRequest -> ServiceCatalog is a restrict relation, so requests are removed first
      await this.prisma.$transaction([
        this.prisma.serviceRequest.deleteMany({ where: { tenantId } }),
        this.prisma.tenant.delete({ where: { id: tenantId } }),
      ]);
    } catch (e: any) {
      if (e && e.code === 'P2003') {
        throw new BadRequestException('This company still has linked data that blocks deletion. Send the server error message to the developer.');
      }
      throw e;
    }

    await this.audit.log({
      tenantId: null,
      userId: actor ? actor.userId : null,
      userEmail: actor ? actor.email : undefined,
      action: 'TENANT_DELETED',
      entity: 'Tenant',
      entityId: tenantId,
      changes: { name: tenant.name, subdomain: tenant.subdomain, users: userCount, tickets: ticketCount, assets: assetCount },
    });

    return { message: 'Company "' + tenant.name + '" and all its data were deleted' };
  }

  // ================= USERS =================
  async getAllUsers(tenantId?: string) {
    const where: any = { role: { not: 'SUPER_ADMIN' } };
    if (tenantId) where.tenantId = tenantId;
    return this.prisma.user.findMany({
      where,
      select: {
        ...SAFE_USER_SELECT,
        tenant: { select: { id: true, name: true, subdomain: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateUser(id: string, data: any, actor?: any) {
    data = data || {};
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === 'SUPER_ADMIN') throw new ForbiddenException('Super Admin accounts cannot be changed here');

    const upd: any = {};

    if (data.firstName !== undefined) {
      const v = this.str(data.firstName);
      if (!v) throw new BadRequestException('First name is required');
      if (v !== user.firstName) upd.firstName = v;
    }
    if (data.lastName !== undefined) {
      const v = this.str(data.lastName);
      if (!v) throw new BadRequestException('Last name is required');
      if (v !== user.lastName) upd.lastName = v;
    }
    if (data.email !== undefined) {
      const e = this.cleanEmail(data.email);
      if (e !== user.email) {
        if (await this.emailTaken(e, user.id)) throw new ConflictException('This email is already used by another user');
        upd.email = e;
      }
    }
    if (data.role !== undefined) {
      const r = this.str(data.role);
      if (USER_ROLES.indexOf(r) === -1) throw new BadRequestException('Invalid role');
      if (r !== user.role) upd.role = r;
    }
    if (data.status !== undefined) {
      const s = this.str(data.status);
      if (USER_STATUSES.indexOf(s) === -1) throw new BadRequestException('Invalid status');
      if (s !== user.status) upd.status = s;
    }
    const newPassword = data.password === undefined || data.password === null ? '' : String(data.password);
    if (newPassword !== '') upd.passwordHash = await bcrypt.hash(this.cleanPassword(newPassword), 10);

    const losingAdmin =
      user.role === 'COMPANY_ADMIN' &&
      ((upd.role && upd.role !== 'COMPANY_ADMIN') || (upd.status && upd.status !== 'ACTIVE'));
    if (losingAdmin && (await this.isLastActiveAdmin(user))) {
      throw new BadRequestException('This is the last active Company Admin of the company. Make another user Company Admin first.');
    }

    // Employee / Technician need base permissions (Company Admins keep an empty list)
    if (upd.role && (upd.role === 'EMPLOYEE' || upd.role === 'TECHNICIAN')) {
      const perms: any = user.permissions;
      if (!Array.isArray(perms) || perms.length === 0) upd.permissions = DEFAULT_BASE_PERMISSIONS;
    }

    if (Object.keys(upd).length === 0) {
      return { message: 'Nothing to update' };
    }

    let saved: any;
    try {
      saved = await this.prisma.user.update({ where: { id }, data: upd, select: SAFE_USER_SELECT });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('This email already exists in this company');
      throw e;
    }

    await this.audit.log({
      tenantId: user.tenantId,
      userId: actor ? actor.userId : null,
      userEmail: actor ? actor.email : undefined,
      action: 'USER_UPDATED',
      entity: 'User',
      entityId: id,
      changes: {
        changedFields: Object.keys(upd).filter((k) => k !== 'passwordHash' && k !== 'permissions'),
        passwordChanged: newPassword !== '',
        by: 'SUPER_ADMIN',
      },
    });

    return saved;
  }

  async deleteUser(id: string, actor: any) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === 'SUPER_ADMIN') throw new ForbiddenException('Super Admin accounts cannot be deleted here');
    if (actor && user.id === actor.userId) throw new ForbiddenException('You cannot delete yourself');

    if (user.status === 'ACTIVE' && (await this.isLastActiveAdmin(user))) {
      throw new BadRequestException('This is the last active Company Admin of the company. Create another admin first, or delete the whole company.');
    }

    try {
      // These tables store userId without a database relation, so they are cleaned here
      await this.prisma.$transaction([
        this.prisma.leaveBalance.deleteMany({ where: { userId: id } }),
        this.prisma.leaveRequest.deleteMany({ where: { userId: id } }),
        this.prisma.inventoryRequest.deleteMany({ where: { userId: id } }),
        this.prisma.serviceRequest.deleteMany({ where: { requestedById: id } }),
        this.prisma.user.delete({ where: { id } }),
      ]);
    } catch (e: any) {
      if (e && e.code === 'P2003') {
        throw new BadRequestException('This user still has linked data that blocks deletion. Send the server error message to the developer.');
      }
      throw e;
    }

    await this.audit.log({
      tenantId: user.tenantId,
      userId: actor ? actor.userId : null,
      userEmail: actor ? actor.email : undefined,
      action: 'USER_DELETED',
      entity: 'User',
      entityId: id,
      changes: { email: user.email, role: user.role, by: 'SUPER_ADMIN' },
    });

    return { message: 'User deleted successfully' };
  }

  // ================= STATS / REVENUE / PLANS =================
  async getStats() {
    const [totalTenants, activeTenants, suspendedTenants, totalUsers, totalTickets] = await Promise.all([
      this.prisma.tenant.count({ where: { subdomain: { not: 'platform' } } }),
      this.prisma.tenant.count({ where: { status: 'ACTIVE', subdomain: { not: 'platform' } } }),
      this.prisma.tenant.count({ where: { status: 'SUSPENDED', subdomain: { not: 'platform' } } }),
      this.prisma.user.count({ where: { role: { not: 'SUPER_ADMIN' } } }),
      this.prisma.ticket.count(),
    ]);
    return { totalTenants, activeTenants, suspendedTenants, totalUsers, totalTickets };
  }

  async getRevenue() {
    const [paidInvoices, pendingInvoices, totalRevenue] = await Promise.all([
      this.prisma.invoice.count({ where: { status: 'PAID' } }),
      this.prisma.invoice.count({ where: { status: { in: ['PENDING', 'PENDING_VERIFICATION'] } } }),
      this.prisma.invoice.aggregate({ where: { status: 'PAID' }, _sum: { amount: true } }),
    ]);

    const tenants = await this.prisma.tenant.findMany({
      where: { status: 'ACTIVE', subscriptionPlanId: { not: null } },
      include: { subscriptionPlan: true },
    });

    const mrr = tenants.reduce((sum, t) => {
      if (!t.subscriptionPlan) return sum;
      return sum + (t.subscriptionPlan.billingCycle === 'MONTHLY' ? t.subscriptionPlan.price : t.subscriptionPlan.price / 12);
    }, 0);

    return {
      mrr: Math.round(mrr),
      arr: Math.round(mrr * 12),
      totalRevenue: totalRevenue._sum.amount || 0,
      paidInvoices,
      pendingInvoices,
    };
  }

  async getSubscriptionPlans() {
    return this.prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { price: 'asc' } });
  }

  // The modules a plan includes (empty or missing list = the plan has no modules saved)
  private async modulesOfPlan(planId: string): Promise<string[] | null> {
    const plan: any = await this.prisma.subscriptionPlan.findUnique({ where: { id: planId }, select: { features: true } });
    if (!plan || !Array.isArray(plan.features)) return null;
    const list = normalizeModules(plan.features);
    return list.length > 0 ? list : null;
  }

  // Only known plan fields are saved. features = the list of modules this plan includes.
  private planData(data: any, isNew: boolean): any {
    data = data || {};
    const out: any = {};
    if (data.name !== undefined || isNew) {
      const n = this.str(data.name);
      if (!n) throw new BadRequestException('Plan name is required');
      out.name = n;
    }
    if (data.description !== undefined) out.description = this.str(data.description) || null;
    if (data.price !== undefined || isNew) {
      const p = data.price === '' || data.price === null || data.price === undefined ? NaN : Number(data.price);
      if (isNaN(p) || p < 0) throw new BadRequestException('Price must be a number (0 or more)');
      out.price = p;
    }
    if (data.billingCycle !== undefined) {
      const b = this.str(data.billingCycle);
      if (b !== 'MONTHLY' && b !== 'YEARLY') throw new BadRequestException('Billing cycle must be MONTHLY or YEARLY');
      out.billingCycle = b;
    }
    for (const k of ['maxUsers', 'maxAssets', 'maxDevices']) {
      if (data[k] === undefined || data[k] === null || data[k] === '') continue;
      const n = parseInt(String(data[k]), 10);
      if (isNaN(n) || n < 0) throw new BadRequestException(k + ' must be a whole number (0 or more)');
      out[k] = n;
    }
    if (data.isActive !== undefined) out.isActive = !!data.isActive;
    if (data.features !== undefined) {
      if (!Array.isArray(data.features)) throw new BadRequestException('features must be a list of modules');
      out.features = normalizeModules(data.features);
    }
    return out;
  }

  async createPlan(data: any) {
    return this.prisma.subscriptionPlan.create({ data: this.planData(data, true) });
  }

  async updatePlan(id: string, data: any) {
    return this.prisma.subscriptionPlan.update({ where: { id }, data: this.planData(data, false) });
  }

  async deletePlan(id: string) {
    return this.prisma.subscriptionPlan.update({ where: { id }, data: { isActive: false } });
  }
}