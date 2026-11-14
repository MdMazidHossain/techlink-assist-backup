import { Controller, Get, Post, Body, Param, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { TroubleshootingService } from './troubleshooting.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('troubleshooting')
@UseGuards(JwtAuthGuard, TenantGuard)
export class TroubleshootingController {
  constructor(private readonly service: TroubleshootingService) {}

  @Get('catalog')
  getCatalog() {
    return this.service.getProblemCatalog();
  }

  @Get('devices')
  getDevices(@Req() req: Request & { user: any }) {
    return this.service.getDevices(req.user.tenantId);
  }

  @Post('scan')
  runScan(@Req() req: Request & { user: any }) {
    return this.service.runDiagnostics(req.user.tenantId);
  }

  @Post('diagnose')
  diagnoseProblem(@Req() req: Request & { user: any }, @Body() data: { problemId: number; deviceId?: string }) {
    return this.service.createDiagnosticFromProblem(req.user.tenantId, data.deviceId || null, data.problemId);
  }

  @Get('diagnostics')
  getDiagnostics(@Req() req: Request & { user: any }) {
    return this.service.getDiagnostics(req.user.tenantId);
  }

  @Post('diagnostics/:id/resolve')
  resolve(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.resolveDiagnostic(req.user.tenantId, id);
  }

  @Post('diagnostics/:id/fix')
  fix(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { problemId?: number }) {
    return this.service.executeFix(req.user.tenantId, id, req.user.userId, data.problemId);
  }
}
