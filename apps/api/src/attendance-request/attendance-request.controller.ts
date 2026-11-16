import { Controller, Get, Post, Patch, Body, Param, Query, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { AttendanceRequestService } from './attendance-request.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/guards/permissions.guard';

type AuthReq = Request & { user: any };

@Controller('attendance-requests')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class AttendanceRequestController {
  constructor(private readonly service: AttendanceRequestService) {}

  private assertAdmin(req: AuthReq) {
    const role = req.user.role;
    if (role !== 'COMPANY_ADMIN' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Company Admin can do this');
    }
  }

  // ----- Employee -----
  @Get('my')
  @RequirePermissions('USE_ATTENDANCE')
  mine(@Req() req: AuthReq) {
    return this.service.listMine(req.user.tenantId, req.user.userId);
  }

  @Post()
  @RequirePermissions('USE_ATTENDANCE')
  create(@Req() req: AuthReq, @Body() data: any) {
    return this.service.create(req.user.tenantId, req.user, data);
  }

  @Patch(':id/cancel')
  @RequirePermissions('USE_ATTENDANCE')
  cancel(@Req() req: AuthReq, @Param('id') id: string) {
    return this.service.cancel(req.user.tenantId, id, req.user);
  }

  // ----- Admin -----
  @Get()
  list(@Req() req: AuthReq, @Query('status') status?: string) {
    this.assertAdmin(req);
    return this.service.listAll(req.user.tenantId, status);
  }

  @Patch(':id/approve')
  approve(@Req() req: AuthReq, @Param('id') id: string) {
    this.assertAdmin(req);
    return this.service.approve(req.user.tenantId, id, req.user);
  }

  @Patch(':id/reject')
  reject(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.reject(req.user.tenantId, id, req.user, data ? data.note : '');
  }
}