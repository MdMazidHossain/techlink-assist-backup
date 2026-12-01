/* TL_NOC */
import { Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { assertRead, assertWrite } from './isp.util';
import { publicRouter } from './isp-routers.controller';
import { publicOlt } from './isp-olts.controller';
import { IspMonitorService } from './isp-monitor.service';

type AuthReq = Request & { user: any };

@Controller('isp/monitoring')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_MONITORING')
export class IspMonitoringController {
  constructor(private prisma: PrismaService, private monitor: IspMonitorService) {}

  private async overview(tenantId: string) {
    const db: any = this.prisma as any;
    const [routers, olts, alerts] = await Promise.all([
      this.prisma.ispRouter.findMany({ where: { tenantId }, orderBy: { name: 'asc' } }),
      this.prisma.ispOlt.findMany({ where: { tenantId }, orderBy: { name: 'asc' } }),
      db.ispAlert.findMany({ where: { tenantId, status: 'OPEN' }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    const sum = (f: (o: any) => any) => olts.reduce((a, o) => a + (f(o) || 0), 0);
    return {
      routers: routers.map(publicRouter),
      olts: olts.map(publicOlt),
      alerts: { open: alerts, openCount: alerts.length },
      totals: {
        routers: routers.length,
        routersOnline: routers.filter((r) => r.status === 'ONLINE').length,
        routersOffline: routers.filter((r) => r.status === 'OFFLINE').length,
        olts: olts.length,
        oltsOnline: olts.filter((o) => o.status === 'ONLINE').length,
        oltsOffline: olts.filter((o) => o.status === 'OFFLINE').length,
        onuActive: sum((o) => o.onuActive),
        onuOffline: sum((o) => o.onuOffline),
        onuLowSignal: sum((o) => o.onuLowSignal),
        openAlerts: alerts.length,
      },
    };
  }

  @Get('overview')
  get(@Req() req: AuthReq) {
    assertRead(req);
    return this.overview(req.user.tenantId);
  }

  // Checks every router and OLT now (raises / resolves alerts), then returns the fresh overview
  @Post('check-all')
  async checkAll(@Req() req: AuthReq) {
    assertWrite(req);
    const tenantId = req.user.tenantId;
    const [routers, olts] = await Promise.all([
      this.prisma.ispRouter.findMany({ where: { tenantId } }),
      this.prisma.ispOlt.findMany({ where: { tenantId } }),
    ]);
    const jobs = Promise.all([
      ...routers.map((r) => this.monitor.checkRouter(r, true).catch(() => null)),
      ...olts.map((o) => this.monitor.checkOlt(o, true).catch(() => null)),
    ]);
    // answer before the web proxy gives up; slow OLT polls finish in the background
    await Promise.race([jobs, new Promise((resolve) => setTimeout(resolve, 22000))]);
    return this.overview(tenantId);
  }
}
