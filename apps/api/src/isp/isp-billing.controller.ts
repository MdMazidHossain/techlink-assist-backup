import {
  BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { MONTH_RX, PAY_METHODS, assertRead, assertWrite, isOverdue, str } from './isp.util';
import { MikrotikService } from './mikrotik.service';

type AuthReq = Request & { user: any };

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

@Controller('isp/billing')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_BILLING')
export class IspBillingController {
  constructor(private prisma: PrismaService, private mt: MikrotikService) {}

  private cleanMonth(m?: string): string {
    const v = str(m) || currentMonth();
    if (!MONTH_RX.test(v)) throw new BadRequestException('Month must be YYYY-MM');
    return v;
  }

  // UNPAID invoices whose due day has passed become OVERDUE
  private async refreshOverdue(tenantId: string): Promise<number> {
    const now = new Date();
    const rows = await this.prisma.ispInvoice.findMany({
      where: { tenantId, status: 'UNPAID' },
      select: { id: true, billingMonth: true, subscriber: { select: { billingDay: true } } },
    });
    const ids = rows.filter((r) => isOverdue(r.billingMonth, r.subscriber.billingDay, now)).map((r) => r.id);
    if (ids.length > 0) await this.prisma.ispInvoice.updateMany({ where: { id: { in: ids } }, data: { status: 'OVERDUE' } });
    return ids.length;
  }

  @Get('invoices')
  async invoices(@Req() req: AuthReq, @Query('month') month?: string, @Query('status') status?: string) {
    assertRead(req);
    const tenantId = req.user.tenantId;
    await this.refreshOverdue(tenantId);
    const where: any = { tenantId, billingMonth: this.cleanMonth(month) };
    if (status) where.status = status;
    return this.prisma.ispInvoice.findMany({
      where,
      include: { subscriber: { select: { id: true, name: true, phone: true, pppoeUsername: true, zone: true, status: true } } },
      orderBy: { createdAt: 'desc' },
      take: 2000,
    });
  }

  @Get('summary')
  async summary(@Req() req: AuthReq, @Query('month') month?: string) {
    assertRead(req);
    const tenantId = req.user.tenantId;
    await this.refreshOverdue(tenantId);
    const m = this.cleanMonth(month);
    const rows = await this.prisma.ispInvoice.findMany({ where: { tenantId, billingMonth: m }, select: { amount: true, status: true } });
    const sum = (f: (r: any) => boolean) => rows.filter(f).reduce((a, r) => a + r.amount, 0);
    const cnt = (f: (r: any) => boolean) => rows.filter(f).length;
    return {
      month: m,
      billed: sum(() => true),
      billedCount: rows.length,
      collected: sum((r) => r.status === 'PAID'),
      collectedCount: cnt((r) => r.status === 'PAID'),
      due: sum((r) => r.status !== 'PAID'),
      dueCount: cnt((r) => r.status !== 'PAID'),
      overdueCount: cnt((r) => r.status === 'OVERDUE'),
    };
  }

  // Creates this month's bill for every ACTIVE subscriber that does not have one yet
  @Post('generate')
  async generate(@Req() req: AuthReq, @Body() body: { month?: string }) {
    assertWrite(req);
    const tenantId = req.user.tenantId;
    const month = this.cleanMonth(body && body.month);
    const subs = await this.prisma.ispSubscriber.findMany({
      where: { tenantId, status: 'ACTIVE' },
      select: { id: true, ispPackage: { select: { monthlyPrice: true } } },
    });
    const made = await this.prisma.ispInvoice.createMany({
      data: subs.map((s) => ({ tenantId, subscriberId: s.id, billingMonth: month, amount: s.ispPackage.monthlyPrice })),
      skipDuplicates: true,
    });
    return { month, created: made.count, skipped: subs.length - made.count };
  }

  @Patch('invoices/:id/pay')
  async pay(@Req() req: AuthReq, @Param('id') id: string, @Body() body: { paymentMethod?: string }) {
    assertWrite(req);
    const method = str(body && body.paymentMethod).toUpperCase();
    if (PAY_METHODS.indexOf(method) === -1) throw new BadRequestException('Payment method must be CASH, BKASH, NAGAD or BANK');
    const inv = await this.prisma.ispInvoice.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!inv) throw new NotFoundException('Invoice not found');
    if (inv.status === 'PAID') throw new ConflictException('This invoice is already paid');
    const [saved] = await this.prisma.$transaction([
      this.prisma.ispInvoice.update({ where: { id }, data: { status: 'PAID', paymentMethod: method, paidAt: new Date() } }),
      // paying brings a suspended / expired customer back to ACTIVE
      this.prisma.ispSubscriber.update({ where: { id: inv.subscriberId }, data: { status: 'ACTIVE' } }),
    ]);
    const subRow = await this.prisma.ispSubscriber.findUnique({ where: { id: inv.subscriberId } });
    const routerSync = subRow ? await this.mt.syncSubscriber(subRow) : null;
    return { ...saved, routerSync };
  }

  // Suspends every ACTIVE subscriber that has an overdue invoice
  @Post('suspend-overdue')
  async suspendOverdue(@Req() req: AuthReq) {
    assertWrite(req);
    const tenantId = req.user.tenantId;
    await this.refreshOverdue(tenantId);
    const rows = await this.prisma.ispInvoice.findMany({
      where: { tenantId, status: 'OVERDUE', subscriber: { status: 'ACTIVE' } },
      select: { subscriberId: true },
      distinct: ['subscriberId'],
    });
    const ids = rows.map((r) => r.subscriberId);
    if (ids.length > 0) await this.prisma.ispSubscriber.updateMany({ where: { id: { in: ids }, tenantId }, data: { status: 'SUSPENDED' } });
    const toSync = ids.length > 0 ? await this.prisma.ispSubscriber.findMany({ where: { id: { in: ids }, tenantId } }) : [];
    let routerFailed = 0;
    for (const sRow of toSync) {
      const rs: any = await this.mt.syncSubscriber(sRow);
      if (rs && rs.ok === false) routerFailed++;
    }
    return { suspended: ids.length, routerFailed };
  }
}
