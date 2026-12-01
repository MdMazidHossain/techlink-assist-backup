/* TL_NOC */
import { Controller, Get, NotFoundException, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { assertRead, assertWrite } from './isp.util';

type AuthReq = Request & { user: any };

@Controller('isp/alerts')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_MONITORING')
export class IspAlertsController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async list(@Req() req: AuthReq, @Query('status') status?: string) {
    assertRead(req);
    const db: any = this.prisma as any;
    const where: any = { tenantId: req.user.tenantId };
    if (status && (status === 'OPEN' || status === 'RESOLVED')) where.status = status;
    return db.ispAlert.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 });
  }

  @Patch(':id/resolve')
  async resolve(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const db: any = this.prisma as any;
    const found = await db.ispAlert.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('Alert not found');
    return db.ispAlert.update({ where: { id }, data: { status: 'RESOLVED', resolvedAt: new Date() } });
  }
}