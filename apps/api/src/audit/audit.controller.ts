import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('audit')
@UseGuards(JwtAuthGuard, TenantGuard)
export class AuditController {
  constructor(private readonly service: AuditService) {}

  // GET /audit/logs?search=...&action=...&from=ISO&to=ISO&limit=300
  @Get('logs')
  getLogs(
    @Req() req: Request & { user: any },
    @Query('action') action?: string,
    @Query('userId') userId?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 100;
    return this.service.getLogs(req.user.tenantId, {
      action,
      userId,
      search,
      from,
      to,
      limit: Math.min(Math.max(isNaN(n) ? 100 : n, 1), 500),
    });
  }

  // distinct action names (for the Action filter dropdown)
  @Get('actions')
  getActions(@Req() req: Request & { user: any }) {
    return this.service.actions(req.user.tenantId);
  }

  @Get('stats')
  getStats(@Req() req: Request & { user: any }) {
    return this.service.getStats(req.user.tenantId);
  }
}
