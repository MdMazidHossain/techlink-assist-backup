/* TL_TWO_WAY_SYNC */
import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { SUB_STATUSES, assertRead, assertWrite, encryptSecret, publicSubscriber, str, subscriberData } from './isp.util';
import { MikrotikService } from './mikrotik.service';
import { IspSyncService } from './isp-sync.service';

type AuthReq = Request & { user: any };

const INCLUDE_PACKAGE = { ispPackage: { select: { id: true, name: true, bandwidthMbps: true, monthlyPrice: true } } };

function randomPassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(10);
  let out = '';
  for (let i = 0; i < 10; i++) out += chars[bytes[i] % chars.length];
  return out;
}

@Controller('isp/subscribers')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_SUBSCRIBERS')
export class IspSubscribersController {
  constructor(private prisma: PrismaService, private mt: MikrotikService, private codes: IspSyncService) {}

  private async assertPackage(tenantId: string, packageId: string) {
    const p = await this.prisma.ispPackage.findFirst({ where: { id: packageId, tenantId } });
    if (!p) throw new BadRequestException('Please choose a valid package');
  }

  private async assertRouter(tenantId: string, routerId: string) {
    const r = await this.prisma.ispRouter.findFirst({ where: { id: routerId, tenantId } });
    if (!r) throw new BadRequestException('Please choose a valid router');
  }

  @Get()
  async list(
    @Req() req: AuthReq,
    @Query('q') q?: string,
    @Query('zone') zone?: string,
    @Query('status') status?: string,
    @Query('packageId') packageId?: string,
    @Query('routerId') routerId?: string,
  ) {
    assertRead(req);
    const where: any = { tenantId: req.user.tenantId };
    if (status) {
      if (SUB_STATUSES.indexOf(status) === -1) throw new BadRequestException('Invalid status');
      where.status = status;
    }
    if (zone) where.zone = zone;
    if (packageId) where.packageId = packageId;
    if (routerId) where.routerId = routerId;
    const s = str(q);
    if (s) {
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { phone: { contains: s } },
        { pppoeUsername: { contains: s, mode: 'insensitive' } },
        { address: { contains: s, mode: 'insensitive' } },
        { staticIp: { contains: s } },
        { onuMac: { contains: s, mode: 'insensitive' } },
      ];
    }
    const rows = await this.prisma.ispSubscriber.findMany({
      where,
      include: INCLUDE_PACKAGE,
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });
    return rows.map(publicSubscriber);
  }

  // Exact totals for the summary cards (not limited to the 1000 rows of the list)
  @Get('summary')
  async summary(@Req() req: AuthReq, @Query('routerId') routerId?: string) {
    assertRead(req);
    const tenantId = req.user.tenantId;
    const db: any = this.prisma as any;
    const base: any = routerId ? { tenantId, routerId } : { tenantId };
    const [byStatus, byPkg, pkgs, pushFailed]: any[] = await Promise.all([
      db.ispSubscriber.groupBy({ by: ['status'], where: base, _count: { _all: true } }),
      db.ispSubscriber.groupBy({ by: ['packageId'], where: base, _count: { _all: true } }),
      db.ispPackage.findMany({ where: { tenantId }, select: { id: true, name: true, bandwidthMbps: true }, orderBy: { name: 'asc' } }),
      db.ispSubscriber.count({ where: { ...base, mikrotikSyncStatus: 'FAILED' } }),
    ]);
    const st: Record<string, number> = {};
    let total = 0;
    byStatus.forEach((r: any) => { st[r.status] = r._count._all; total += r._count._all; });
    const pc: Record<string, number> = {};
    byPkg.forEach((r: any) => { pc[r.packageId] = r._count._all; });
    return {
      total,
      byStatus: st,
      pushFailed,
      packages: pkgs.map((p: any) => ({ id: p.id, name: p.name, bandwidthMbps: p.bandwidthMbps, count: pc[p.id] || 0 })),
    };
  }

  // Live numbers read from the routers: total = PPP Secret, active = PPP Active (online now)
  @Get('live-stats')
  async liveStats(@Req() req: AuthReq) {
    assertRead(req);
    const routers = await this.prisma.ispRouter.findMany({ where: { tenantId: req.user.tenantId }, orderBy: { name: 'asc' } });
    const rows = await Promise.all(
      routers.map(async (r) => {
        const c: any = await this.mt.pppoeCounts(r);
        return { routerId: r.id, name: r.name, simulation: !!r.simulation, online: !!c.ok, total: c.total || 0, active: c.active || 0, message: c.message };
      }),
    );
    return {
      routers: rows,
      totals: {
        routers: rows.length,
        routersOnline: rows.filter((x) => x.online).length,
        total: rows.reduce((a, x) => a + x.total, 0),
        active: rows.reduce((a, x) => a + x.active, 0),
      },
    };
  }

  @Get('zones')
  async zones(@Req() req: AuthReq) {
    assertRead(req);
    const rows = await this.prisma.ispSubscriber.findMany({
      where: { tenantId: req.user.tenantId, zone: { not: null } },
      distinct: ['zone'],
      select: { zone: true },
      orderBy: { zone: 'asc' },
    });
    return rows.map((r) => r.zone);
  }

  // Body may contain pushToRouter: true  -> also creates the PPPoE secret on the MikroTik router.
  // The customer is ALWAYS saved. If the router fails, the error is returned in routerPush and kept on the customer.
  @Post()
  async create(@Req() req: AuthReq, @Body() body: any) {
    assertWrite(req);
    const tenantId = req.user.tenantId;
    const data = subscriberData(body, false);
    const push = !!(body && (body.pushToRouter === true || body.pushToRouter === 'true'));
    if (!data.packageId) throw new BadRequestException('Package is required');
    await this.assertPackage(tenantId, data.packageId);
    if (data.routerId) await this.assertRouter(tenantId, data.routerId);
    if (push) {
      if (!data.routerId) throw new BadRequestException('Choose a router to create the PPPoE user on MikroTik');
      if (!data.pppoeUsername) throw new BadRequestException('PPPoE username is required to create it on MikroTik');
      if (!data.pppoePassword) data.pppoePassword = encryptSecret(randomPassword());
    }
    let created: any;
    try {
      created = await this.prisma.ispSubscriber.create({
        data: { tenantId, ...data, customerCode: await this.codes.next(tenantId) },
        include: INCLUDE_PACKAGE,
      });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('This PPPoE username or customer code is already used by another subscriber');
      throw e;
    }
    if (!push) return publicSubscriber(created);
    const routerPush = await this.mt.pushAndRecord(created);
    const fresh = await this.prisma.ispSubscriber.findFirst({ where: { id: created.id }, include: INCLUDE_PACKAGE });
    return { ...publicSubscriber(fresh || created), routerPush };
  }

  // "Retry Push to MikroTik"
  @Post(':id/push')
  async retryPush(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const found = await this.prisma.ispSubscriber.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Subscriber not found');
    if (!found.routerId) throw new BadRequestException('This customer has no router selected. Edit the customer and choose a router first.');
    const routerPush = await this.mt.pushAndRecord(found);
    const fresh = await this.prisma.ispSubscriber.findFirst({ where: { id }, include: INCLUDE_PACKAGE });
    return { ...publicSubscriber(fresh || found), routerPush };
  }

  @Patch(':id')
  async update(@Req() req: AuthReq, @Param('id') id: string, @Body() body: any) {
    assertWrite(req);
    const found = await this.prisma.ispSubscriber.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Subscriber not found');
    const data = subscriberData(body, true);
    if (data.packageId !== undefined) {
      if (!data.packageId) throw new BadRequestException('Package is required');
      await this.assertPackage(req.user.tenantId, data.packageId);
    }
    if (data.routerId) await this.assertRouter(req.user.tenantId, data.routerId);
    try {
      const saved = await this.prisma.ispSubscriber.update({ where: { id }, data, include: INCLUDE_PACKAGE });
      let sync: any = null;
      if (saved.status !== found.status) sync = await this.mt.syncSubscriber(saved);
      return sync ? { ...publicSubscriber(saved), routerSync: sync } : publicSubscriber(saved);
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('This PPPoE username is already used by another subscriber');
      throw e;
    }
  }

  @Patch(':id/status')
  async setStatus(@Req() req: AuthReq, @Param('id') id: string, @Body() body: { status?: string }) {
    assertWrite(req);
    const s = str(body && body.status).toUpperCase();
    if (SUB_STATUSES.indexOf(s) === -1) throw new BadRequestException('Invalid status');
    const found = await this.prisma.ispSubscriber.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Subscriber not found');
    const saved = await this.prisma.ispSubscriber.update({ where: { id }, data: { status: s }, include: INCLUDE_PACKAGE });
    const routerSync = await this.mt.syncSubscriber(saved);
    return { ...publicSubscriber(saved), routerSync };
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const found = await this.prisma.ispSubscriber.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Subscriber not found');
    await this.prisma.ispSubscriber.delete({ where: { id } });
    return { message: 'Subscriber deleted' };
  }
}