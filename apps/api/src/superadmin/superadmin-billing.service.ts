import {
  Injectable, BadRequestException, NotFoundException, ForbiddenException, OnModuleInit, OnModuleDestroy,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailService } from '../email/email.service';
import { normalizeModules, resolveModules } from '../modules/modules.constants';

const DAY_MS = 24 * 60 * 60 * 1000;
const TAKA = '\u09F3';
const INVOICE_STATUSES = ['PENDING', 'PAID', 'OVERDUE', 'CANCELLED', 'PENDING_VERIFICATION'];
const OPEN_STATUSES = ['PENDING', 'OVERDUE', 'PENDING_VERIFICATION'];

@Injectable()
export class SuperAdminBillingService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | null = null;
  private first: ReturnType<typeof setTimeout> | null = null;
  private running = false;

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private notifications: NotificationsService,
    private email: EmailService,
  ) {}

  // The billing check runs by itself: 2 minutes after start, then every 6 hours.
  // It is safe to run often: one invoice per company per billing period.
  onModuleInit() {
    this.first = setTimeout(() => { this.generate(); }, 2 * 60 * 1000);
    this.timer = setInterval(() => { this.generate(); }, 6 * 60 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.first) clearTimeout(this.first);
    if (this.timer) clearInterval(this.timer);
  }

  // ================= SUBSCRIPTIONS =================
  async getSubscriptions() {
    const now = Date.now();
    const tenants: any[] = await this.prisma.tenant.findMany({
      where: { subdomain: { not: 'platform' } },
      include: { subscriptionPlan: true },
      orderBy: { createdAt: 'desc' },
    });

    const paid: any[] = await (this.prisma.invoice as any).groupBy({
      by: ['tenantId'],
      where: { status: 'PAID' },
      _sum: { amount: true },
      _max: { paidAt: true },
    });
    const open: any[] = await (this.prisma.invoice as any).groupBy({
      by: ['tenantId'],
      where: { status: { in: OPEN_STATUSES } },
      _count: { _all: true },
    });
    const paidMap = new Map<string, any>();
    paid.forEach((p) => paidMap.set(p.tenantId, p));
    const openMap = new Map<string, number>();
    open.forEach((o) => openMap.set(o.tenantId, o._count ? o._count._all : 0));

    const summary = { total: 0, active: 0, expiringSoon: 0, expired: 0, suspended: 0 };

    const rows = tenants.map((t) => {
      const ends = t.subscriptionEndsAt ? new Date(t.subscriptionEndsAt).getTime() : null;
      const suspended = !!t.isSuspended || t.status === 'SUSPENDED';
      let state = 'ACTIVE';
      if (suspended) state = 'SUSPENDED';
      else if (ends !== null && ends < now) state = 'EXPIRED';

      const daysLeft = ends !== null ? Math.ceil((ends - now) / DAY_MS) : null;
      const expiringSoon = state === 'ACTIVE' && daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;

      summary.total++;
      if (state === 'ACTIVE') summary.active++;
      if (state === 'EXPIRED') summary.expired++;
      if (state === 'SUSPENDED') summary.suspended++;
      if (expiringSoon) summary.expiringSoon++;

      const p = paidMap.get(t.id);
      return {
        id: t.id,
        name: t.name,
        subdomain: t.subdomain,
        status: t.status,
        isSuspended: suspended,
        planType: t.planType,
        planName: t.subscriptionPlan ? t.subscriptionPlan.name : null,
        planPrice: t.subscriptionPlan ? t.subscriptionPlan.price : 0,
        billingCycle: t.subscriptionPlan ? t.subscriptionPlan.billingCycle : null,
        subscriptionEndsAt: t.subscriptionEndsAt,
        daysLeft,
        state,
        expiringSoon,
        totalPaid: p && p._sum && p._sum.amount ? p._sum.amount : 0,
        lastPaidAt: p && p._max ? p._max.paidAt : null,
        openInvoices: openMap.get(t.id) || 0,
        modules: resolveModules(t.planType, t.enabledModules),
      };
    });

    return { summary, tenants: rows };
  }

  async getSubscriptionStats() {
    const d = await this.getSubscriptions();
    return d.summary;
  }

  // ================= INVOICES / PAYMENTS =================
  private async listInvoices(where: any, limit: number, orderField: string) {
    const items = await this.prisma.invoice.findMany({
      where,
      include: { tenant: { select: { id: true, name: true, subdomain: true } } },
      orderBy: { [orderField]: 'desc' },
      take: limit,
    });
    const totalAmount = items.reduce((s, i) => s + (i.amount || 0), 0);
    return { count: items.length, totalAmount, items };
  }

  private cleanLimit(v: any): number {
    const n = parseInt(String(v === undefined || v === null ? '' : v), 10);
    if (isNaN(n) || n < 1) return 100;
    return Math.min(n, 500);
  }

  async getInvoices(status?: string, limit?: any) {
    const where: any = {};
    const st = String(status || '').trim().toUpperCase();
    if (st) {
      if (INVOICE_STATUSES.indexOf(st) === -1) throw new BadRequestException('Invalid invoice status');
      where.status = st;
    }
    return this.listInvoices(where, this.cleanLimit(limit), 'createdAt');
  }

  async getPaymentHistory(limit?: any) {
    return this.listInvoices({ status: 'PAID' }, this.cleanLimit(limit), 'paidAt');
  }

  // ================= FEATURE TOGGLE =================
  async updateFeatures(tenantId: string, data: any, actor?: any) {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Company not found');
    if (tenant.subdomain === 'platform') throw new ForbiddenException('The platform company cannot be changed here');
    if (!data || !Array.isArray(data.enabledModules)) throw new BadRequestException('enabledModules must be a list');

    const list = normalizeModules(data.enabledModules);
    const updated: any = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { enabledModules: list, planType: 'CUSTOM' } as any,
    });

    await this.audit.log({
      tenantId,
      userId: actor ? actor.userId : null,
      userEmail: actor ? actor.email : undefined,
      action: 'TENANT_FEATURES_UPDATED',
      entity: 'Tenant',
      entityId: tenantId,
      changes: { enabledModules: list },
    });

    return { message: 'Features updated', enabledModules: updated.enabledModules };
  }

  // ================= AUTO BILLING =================
  private async admins(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, role: 'COMPANY_ADMIN', status: 'ACTIVE' },
      select: { id: true, email: true, firstName: true },
    });
  }

  async generate(actor?: any): Promise<any> {
    if (this.running) return { skipped: true };
    this.running = true;
    try {
      const now = new Date();
      const ym = now.toISOString().slice(0, 7);
      const year = ym.slice(0, 4);
      let invoicesCreated = 0;
      let alertsSent = 0;

      // 1) unpaid invoices past their due date -> OVERDUE
      const overdue = await this.prisma.invoice.updateMany({
        where: { status: 'PENDING', dueDate: { lt: now } },
        data: { status: 'OVERDUE' },
      });

      // 2) one invoice per active company per billing period
      const tenants: any[] = await this.prisma.tenant.findMany({
        where: { status: 'ACTIVE', isSuspended: false, subdomain: { not: 'platform' }, subscriptionPlanId: { not: null } },
        include: { subscriptionPlan: true },
      });

      for (const t of tenants) {
        const plan = t.subscriptionPlan;
        if (!plan || !(plan.price > 0)) continue;

        const yearly = plan.billingCycle === 'YEARLY';
        const period = yearly ? year : ym;
        const tag = '(' + period + ')';

        const exists = await this.prisma.invoice.findFirst({
          where: { tenantId: t.id, description: { contains: tag } },
          select: { id: true },
        });
        if (exists) continue;

        let invoice: any = null;
        try {
          invoice = await this.prisma.invoice.create({
            data: {
              tenantId: t.id,
              invoiceNumber: 'INV-' + period.replace('-', '') + '-' + t.id.slice(0, 6).toUpperCase(),
              amount: plan.price,
              status: 'PENDING',
              dueDate: new Date(now.getTime() + 7 * DAY_MS),
              description: 'TechLink Assist Subscription - ' + plan.name + ' ' + tag,
            },
          });
        } catch (e: any) {
          if (e && e.code === 'P2002') continue;
          console.error('[billing] invoice create failed for ' + t.name + ':', e && e.message ? e.message : e);
          continue;
        }
        invoicesCreated++;

        const admins = await this.admins(t.id);
        for (const a of admins) {
          try {
            await this.notifications.create(t.id, a.id, {
              type: 'SYSTEM',
              title: 'New Invoice',
              message: 'Invoice ' + invoice.invoiceNumber + ' for ' + TAKA + invoice.amount + ' is due on ' + invoice.dueDate.toISOString().slice(0, 10) + '.',
              link: '/company/settings',
            });
          } catch (e: any) {
            console.error('[billing] notification failed:', e && e.message ? e.message : e);
          }
          await this.email.sendEmail(
            a.email,
            '[TechLink Assist] New invoice ' + invoice.invoiceNumber,
            '<div style="font-family: Arial; padding: 20px;"><h2>New Invoice</h2>' +
              '<p>Hello ' + a.firstName + ',</p>' +
              '<p>A new invoice was created for <strong>' + t.name + '</strong>.</p>' +
              '<p><strong>Invoice:</strong> ' + invoice.invoiceNumber + '<br/>' +
              '<strong>Amount:</strong> ' + TAKA + invoice.amount + '<br/>' +
              '<strong>Due date:</strong> ' + invoice.dueDate.toISOString().slice(0, 10) + '</p>' +
              '<p>Please log in and open Settings to pay.</p></div>',
          );
        }
      }

      // 3) subscriptions ending within 3 days -> alert the Company Admins (once a day)
      const soon: any[] = await this.prisma.tenant.findMany({
        where: {
          status: 'ACTIVE',
          isSuspended: false,
          subdomain: { not: 'platform' },
          subscriptionEndsAt: { gte: now, lte: new Date(now.getTime() + 3 * DAY_MS) },
        },
      });
      for (const t of soon) {
        const admins = await this.admins(t.id);
        for (const a of admins) {
          const dup = await this.prisma.notification.findFirst({
            where: {
              tenantId: t.id,
              userId: a.id,
              title: 'Subscription Expiring Soon',
              createdAt: { gte: new Date(now.getTime() - DAY_MS) },
            },
            select: { id: true },
          });
          if (dup) continue;
          const endStr = new Date(t.subscriptionEndsAt).toISOString().slice(0, 10);
          try {
            await this.notifications.create(t.id, a.id, {
              type: 'SYSTEM',
              title: 'Subscription Expiring Soon',
              message: 'Your subscription ends on ' + endStr + '. Please pay your invoice to avoid interruption.',
              link: '/company/settings',
            });
            alertsSent++;
          } catch (e: any) {
            console.error('[billing] alert failed:', e && e.message ? e.message : e);
          }
        }
      }

      if (invoicesCreated > 0 || overdue.count > 0 || alertsSent > 0 || actor) {
        await this.audit.log({
          tenantId: null,
          userId: actor ? actor.userId : null,
          userEmail: actor ? actor.email : undefined,
          action: 'BILLING_RUN',
          entity: 'Invoice',
          changes: { invoicesCreated, markedOverdue: overdue.count, alertsSent, manual: !!actor },
        });
      }

      return { invoicesCreated, markedOverdue: overdue.count, alertsSent };
    } catch (e: any) {
      console.error('[billing] run failed:', e && e.message ? e.message : e);
      return { error: 'Billing job failed: ' + (e && e.message ? e.message : 'unknown error') };
    } finally {
      this.running = false;
    }
  }
}