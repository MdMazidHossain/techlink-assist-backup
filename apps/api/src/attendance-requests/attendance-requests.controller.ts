import { Controller, Get, Post, Patch, Body, Param, Query, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { AttendanceRequestsService } from './attendance-requests.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

type AuthReq = Request & { user: any };

@Controller('attendance-requests')
@UseGuards(JwtAuthGuard, TenantGuard)
export class AttendanceRequestsController {
  constructor(private readonly service: AttendanceRequestsService) {}

  private isAdmin(req: AuthReq) {
    return req.user.role === 'COMPANY_ADMIN' || req.user.role === 'SUPER_ADMIN';
  }

  @Get()
  findAll(@Req() req: AuthReq, @Query('status') status?: string) {
    if (!this.isAdmin(req)) throw new ForbiddenException('Admin only');
    return this.service.findAll(req.user.tenantId, status);
  }

  @Get('my')
  findMy(@Req() req: AuthReq) {
    return this.service.findByUser(req.user.tenantId, req.user.userId);
  }

  @Post()
  create(@Req() req: AuthReq, @Body() data: any) {
    return this.service.create(req.user.tenantId, req.user.userId, req.user.email, data);
  }

  @Patch(':id/approve')
  approve(@Req() req: AuthReq, @Param('id') id: string) {
    if (!this.isAdmin(req)) throw new ForbiddenException('Admin only');
    return this.service.approve(req.user.tenantId, req.user.userId, id);
  }

  @Patch(':id/reject')
  reject(@Req() req: AuthReq, @Param('id') id: string, @Body('note') note?: string) {
    if (!this.isAdmin(req)) throw new ForbiddenException('Admin only');
    return this.service.reject(req.user.tenantId, req.user.userId, id, note);
  }

  @Patch(':id/cancel')
  cancel(@Req() req: AuthReq, @Param('id') id: string) {
    return this.service.cancel(req.user.tenantId, req.user.userId, id);
  }
}