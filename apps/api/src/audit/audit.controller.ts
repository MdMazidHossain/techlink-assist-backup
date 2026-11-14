import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('audit')
@UseGuards(JwtAuthGuard, TenantGuard)
export class AuditController {
  constructor(private readonly service: AuditService) {}

  @Get('logs')
  getLogs(
    @Req() req: Request & { user: any },
    @Query('action') action?: string,
    @Query('userId') userId?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.getLogs(req.user.tenantId, {
      action,
      userId,
      limit: limit ? parseInt(limit) : 100,
    });
  }

  @Get('stats')
  getStats(@Req() req: Request & { user: any }) {
    return this.service.getStats(req.user.tenantId);
  }
}
