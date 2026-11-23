import { Controller, Get, Post, Patch, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { LeaveService } from './leave.service';
import { LeaveBalanceService } from './leave-balance.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('leave')
@UseGuards(JwtAuthGuard, TenantGuard)
export class LeaveController {
  constructor(
    private readonly service: LeaveService,
    private readonly balances: LeaveBalanceService,
  ) {}

  @Get()
  getAll(
    @Req() req: Request & { user: any },
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('leaveType') leaveType?: string,
  ) {
    return this.service.getAll(req.user.tenantId, req.user, { search, status, leaveType });
  }

  // Only my own leave requests (My Leave History)
  @Get('my')
  getMine(@Req() req: Request & { user: any }) {
    return this.service.getMine(req.user.tenantId, req.user);
  }

  // My balance - empty unless admin allowed employees to see it
  @Get('my-balance')
  myBalance(@Req() req: Request & { user: any }, @Query('year') year?: string) {
    return this.balances.myBalance(req.user.tenantId, req.user, year);
  }

  // Live working-days count for the leave request form (own schedule + holidays)
  @Get('working-days')
  workingDays(@Req() req: Request & { user: any }, @Query('start') start?: string, @Query('end') end?: string) {
    return this.service.previewWorkingDays(req.user.tenantId, req.user, start, end);
  }
  @Post()
  create(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.service.create(req.user.tenantId, req.user, data);
  }

  @Patch(':id/approve')
  approve(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.approve(req.user.tenantId, id, req.user);
  }

  @Patch(':id/reject')
  reject(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { reason: string }) {
    return this.service.reject(req.user.tenantId, id, req.user, data ? data.reason : '');
  }
}