import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query, Req, UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { SUB_STATUSES, assertRead, assertWrite, publicSubscriber, str, subscriberData } from './isp.util';
import { MikrotikService } from './mikrotik.service';

type AuthReq = Request & { user: any };

const INCLUDE_PACKAGE = { ispPackage: { select: { id: true, name: true, bandwidthMbps: true, monthlyPrice: true } } };

@Controller('isp/subscribers')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_SUBSCRIBERS')
export class IspSubscribersController {
  constructor(private prisma: PrismaService, private mt: MikrotikService) {}

  private async assertPackage(tenantId: string, packageId: string) {
    const p = await this.prisma.ispPackage.findFirst({ where: { id: packageId, tenantId } });
    if (!p) throw new BadRequestException('Please choose a valid package');
  }

  @Get()
  async list(
    @Req() req: AuthReq,
    @Query('q') q?: string,
    @Query('zone') zone?: string,
    @Query('status') status?: string,
    @Query('packageId') packageId?: string,
  ) {
    assertRead(req);
    const where: any = { tenantId: req.user.tenantId };
    if (status) {
      if (SUB_STATUSES.indexOf(status) === -1) throw new BadRequestException('Invalid status');
      where.status = status;
    }
    if (zone) where.zone = zone;
    if (packageId) where.packageId = packageId;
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
      take: 1000,
    });
    return rows.map(publicSubscriber);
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

  @Post()
  async create(@Req() req: AuthReq, @Body() body: any) {
    assertWrite(req);
    const data = subscriberData(body, false);
    if (!data.packageId) throw new BadRequestException('Package is required');
    await this.assertPackage(req.user.tenantId, data.packageId);
    try {
      const created = await this.prisma.ispSubscriber.create({
        data: { tenantId: req.user.tenantId, ...data },
        include: INCLUDE_PACKAGE,
      });
      return publicSubscriber(created);
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('This PPPoE username is already used by another subscriber');
      throw e;
    }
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

  // Phase 3 will also enable / disable the PPPoE line on the MikroTik router from here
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
