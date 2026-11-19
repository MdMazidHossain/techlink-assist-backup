import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { assertRead, assertWrite, str } from './isp.util';
import { MikrotikService, cleanHost } from './mikrotik.service';

type AuthReq = Request & { user: any };

@Controller('isp/olts')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_MONITORING')
export class IspOltsController {
  constructor(private prisma: PrismaService, private mt: MikrotikService) {}

  private data(body: any, partial: boolean): any {
    const b = body || {};
    const out: any = {};
    if (!partial || b.name !== undefined) {
      const n = str(b.name);
      if (!n) throw new BadRequestException('OLT name is required');
      out.name = n;
    }
    if (!partial || b.ipAddress !== undefined) out.ipAddress = cleanHost(b.ipAddress);
    if (!partial || b.brand !== undefined) {
      const br = str(b.brand);
      if (!br) throw new BadRequestException('Brand is required');
      out.brand = br.slice(0, 60);
    }
    if (!partial || b.totalPonPorts !== undefined) {
      const p = b.totalPonPorts === undefined || b.totalPonPorts === '' ? 8 : parseInt(String(b.totalPonPorts), 10);
      if (!isFinite(p) || p < 1 || p > 256) throw new BadRequestException('PON ports must be between 1 and 256');
      out.totalPonPorts = p;
    }
    if (b.simulation !== undefined) out.simulation = !!b.simulation;
    return out;
  }

  @Get()
  list(@Req() req: AuthReq) {
    assertRead(req);
    return this.prisma.ispOlt.findMany({ where: { tenantId: req.user.tenantId }, orderBy: { name: 'asc' } });
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() body: any) {
    assertWrite(req);
    try {
      return await this.prisma.ispOlt.create({ data: { tenantId: req.user.tenantId, ...this.data(body, false) } });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('An OLT with this name already exists');
      throw e;
    }
  }

  @Patch(':id')
  async update(@Req() req: AuthReq, @Param('id') id: string, @Body() body: any) {
    assertWrite(req);
    const found = await this.prisma.ispOlt.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('OLT not found');
    try {
      return await this.prisma.ispOlt.update({ where: { id }, data: this.data(body, true) });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('An OLT with this name already exists');
      throw e;
    }
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const found = await this.prisma.ispOlt.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('OLT not found');
    await this.prisma.ispOlt.delete({ where: { id } });
    return { message: 'OLT deleted' };
  }

  @Post(':id/check')
  async check(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const found = await this.prisma.ispOlt.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('OLT not found');
    return this.mt.checkOltAndSave(found);
  }
}
