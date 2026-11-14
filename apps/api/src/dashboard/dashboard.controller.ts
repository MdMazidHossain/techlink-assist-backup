import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('dashboard')
@UseGuards(JwtAuthGuard, TenantGuard)
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get('company-stats')
  getCompanyStats(@Req() req: Request & { user: any }) {
    return this.service.getCompanyStats(req.user.tenantId);
  }

  @Get('employee-stats')
  getEmployeeStats(@Req() req: Request & { user: any }) {
    return this.service.getEmployeeStats(req.user.tenantId, req.user.userId);
  }
}
