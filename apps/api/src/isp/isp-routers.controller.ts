import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { assertRead, assertWrite, encryptSecret, str } from './isp.util';
import { MikrotikService, cleanHost } from './mikrotik.service';

type AuthReq = Request & { user: any };

export function publicRouter(r: any): any {
  const { password, ...rest } = r;
  return { ...rest, hasPassword: !!password };
}

@Controller('isp/routers')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_MIKROTIK')
export class IspRoutersController {
  constructor(private prisma: PrismaService, private mt: MikrotikService) {}

  private data(body: any, partial: boolean): any {
    const b = body || {};
    const out: any = {};
    if (!partial || b.name !== undefined) {
      const n = str(b.name);
      if (!n) throw new BadRequestException('Router name is required');
      out.name = n;
    }
    if (!partial || b.ipAddress !== undefined) out.ipAddress = cleanHost(b.ipAddress);
    if (b.apiPort !== undefined || !partial) {
      const p = b.apiPort === undefined || b.apiPort === '' ? 8728 : parseInt(String(b.apiPort), 10);
      if (!isFinite(p) || p < 1 || p > 65535) throw new BadRequestException('API port must be between 1 and 65535');
      out.apiPort = p;
    }
    if (!partial || b.username !== undefined) {
      const u = str(b.username);
      if (!u) throw new BadRequestException('Username is required');
      out.username = u;
    }
    if (b.password !== undefined && String(b.password) !== '') out.password = encryptSecret(String(b.password));
    if (b.simulation !== undefined) out.simulation = !!b.simulation;
    return out;
  }

  @Get()
  async list(@Req() req: AuthReq) {
    assertRead(req);
    const rows = await this.prisma.ispRouter.findMany({ where: { tenantId: req.user.tenantId }, orderBy: { name: 'asc' } });
    return rows.map(publicRouter);
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() body: any) {
    assertWrite(req);
    try {
      const r = await this.prisma.ispRouter.create({ data: { tenantId: req.user.tenantId, ...this.data(body, false) } });
      return publicRouter(r);
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('A router with this name already exists');
      throw e;
    }
  }

  @Patch(':id')
  async update(@Req() req: AuthReq, @Param('id') id: string, @Body() body: any) {
    assertWrite(req);
    const found = await this.prisma.ispRouter.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Router not found');
    try {
      const r = await this.prisma.ispRouter.update({ where: { id }, data: this.data(body, true) });
      return publicRouter(r);
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('A router with this name already exists');
      throw e;
    }
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const found = await this.prisma.ispRouter.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Router not found');
    await this.prisma.$transaction([
      this.prisma.ispSubscriber.updateMany({ where: { tenantId: req.user.tenantId, routerId: id }, data: { routerId: null } }),
      this.prisma.ispRouter.delete({ where: { id } }),
    ]);
    return { message: 'Router deleted' };
  }

  @Post(':id/test')
  async test(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const found = await this.prisma.ispRouter.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Router not found');
    return this.mt.checkRouterAndSave(found);
  }
}
