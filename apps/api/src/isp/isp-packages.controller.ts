import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { assertRead, assertWrite, str } from './isp.util';

type AuthReq = Request & { user: any };

@Controller('isp/packages')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_SUBSCRIBERS')
export class IspPackagesController {
  constructor(private prisma: PrismaService) {}

  private data(body: any, partial: boolean): any {
    const b = body || {};
    const out: any = {};
    if (!partial || b.name !== undefined) {
      const n = str(b.name);
      if (!n) throw new BadRequestException('Package name is required');
      out.name = n;
    }
    if (!partial || b.bandwidthMbps !== undefined) {
      const n = parseInt(String(b.bandwidthMbps), 10);
      if (!isFinite(n) || n <= 0) throw new BadRequestException('Bandwidth (Mbps) must be a positive number');
      out.bandwidthMbps = n;
    }
    if (!partial || b.monthlyPrice !== undefined) {
      const n = Number(b.monthlyPrice);
      if (!isFinite(n) || n < 0) throw new BadRequestException('Monthly price must be 0 or more');
      out.monthlyPrice = n;
    }
    if (b.mikrotikProfile !== undefined) out.mikrotikProfile = str(b.mikrotikProfile) || null;
    return out;
  }

  @Get()
  list(@Req() req: AuthReq) {
    assertRead(req);
    return this.prisma.ispPackage.findMany({
      where: { tenantId: req.user.tenantId },
      include: { _count: { select: { subscribers: true } } },
      orderBy: { monthlyPrice: 'asc' },
    });
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() body: any) {
    assertWrite(req);
    try {
      return await this.prisma.ispPackage.create({ data: { tenantId: req.user.tenantId, ...this.data(body, false) } });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('A package with this name already exists');
      throw e;
    }
  }

  @Patch(':id')
  async update(@Req() req: AuthReq, @Param('id') id: string, @Body() body: any) {
    assertWrite(req);
    const found = await this.prisma.ispPackage.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Package not found');
    try {
      return await this.prisma.ispPackage.update({ where: { id }, data: this.data(body, true) });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('A package with this name already exists');
      throw e;
    }
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const found = await this.prisma.ispPackage.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Package not found');
    const used = await this.prisma.ispSubscriber.count({ where: { packageId: id } });
    if (used > 0) throw new ConflictException('This package is used by ' + used + ' subscriber(s). Move them to another package first.');
    await this.prisma.ispPackage.delete({ where: { id } });
    return { message: 'Package deleted' };
  }
}
