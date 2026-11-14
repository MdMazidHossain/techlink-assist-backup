import { Controller, Get, Post, Put, Delete, Body, Param, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { LeavePolicyService } from './leave-policy.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

type AuthReq = Request & { user: any };

@Controller('leave-policy')
@UseGuards(JwtAuthGuard, TenantGuard)
export class LeavePolicyController {
  constructor(private readonly service: LeavePolicyService) {}

  private assertAdmin(req: AuthReq) {
    const role = req.user.role;
    if (role !== 'COMPANY_ADMIN' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Company Admin can do this');
    }
  }

  // Any logged-in user (leave request form needs the type names)
  @Get('types')
  types(@Req() req: AuthReq) {
    return this.service.listTypes(req.user.tenantId);
  }

  @Get()
  list(@Req() req: AuthReq) {
    this.assertAdmin(req);
    return this.service.listAll(req.user.tenantId);
  }

  @Post()
  create(@Req() req: AuthReq, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.create(req.user.tenantId, req.user, data);
  }

  @Put(':id')
  update(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.update(req.user.tenantId, req.user, id, data);
  }

  @Delete(':id')
  remove(@Req() req: AuthReq, @Param('id') id: string) {
    this.assertAdmin(req);
    return this.service.remove(req.user.tenantId, req.user, id);
  }
}