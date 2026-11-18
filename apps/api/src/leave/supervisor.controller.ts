import { Controller, Get, Post, Patch, Delete, Body, Param, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { SupervisorService } from './supervisor.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

type AuthReq = Request & { user: any };

@Controller('supervisors')
@UseGuards(JwtAuthGuard, TenantGuard)
export class SupervisorController {
  constructor(private readonly service: SupervisorService) {}

  private assertAdmin(req: AuthReq) {
    const role = req.user.role;
    if (role !== 'COMPANY_ADMIN' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Company Admin can do this');
    }
  }

  // Any logged-in user (leave form dropdown + admin list)
  @Get()
  list(@Req() req: AuthReq) {
    return this.service.list(req.user.tenantId);
  }

  // Who am I: owner? supervisor? can approve leave? which permissions? (used by the sidebars)
  @Get('me/access')
  myAccess(@Req() req: AuthReq) {
    return this.service.myAccess(req.user.tenantId, req.user);
  }

  // Supervisor: requests sent to me
  @Get('me/requests')
  myRequests(@Req() req: AuthReq) {
    return this.service.myRequests(req.user.tenantId, req.user);
  }

  @Patch('me/requests/:id/approve')
  approve(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    return this.service.approve(req.user.tenantId, req.user, id, data ? data.note : '');
  }

  @Patch('me/requests/:id/reject')
  reject(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    return this.service.reject(req.user.tenantId, req.user, id, data ? data.note : '');
  }

  @Post()
  create(@Req() req: AuthReq, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.create(req.user.tenantId, req.user, data);
  }

  @Delete(':id')
  remove(@Req() req: AuthReq, @Param('id') id: string) {
    this.assertAdmin(req);
    return this.service.remove(req.user.tenantId, req.user, id);
  }
}