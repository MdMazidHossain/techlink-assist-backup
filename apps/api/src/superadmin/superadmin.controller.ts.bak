import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, Req, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { SuperAdminService } from './superadmin.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type AuthReq = Request & { user: any };

@Controller('superadmin')
@UseGuards(JwtAuthGuard)
export class SuperAdminController {
  constructor(private readonly service: SuperAdminService) {}

  private checkRole(req: AuthReq) {
    if (req.user.role !== 'SUPER_ADMIN') throw new ForbiddenException('Super Admin access required');
  }

  @Get('stats')
  getStats(@Req() req: AuthReq) { this.checkRole(req); return this.service.getStats(); }

  // ----- Companies -----
  @Get('tenants')
  getTenants(@Req() req: AuthReq) { this.checkRole(req); return this.service.getAllTenants(); }

  @Get('tenants/:id')
  getTenantDetails(@Req() req: AuthReq, @Param('id') id: string) {
    this.checkRole(req);
    return this.service.getTenantDetails(id);
  }

  @Post('tenants')
  createTenant(@Req() req: AuthReq, @Body() data: any) {
    this.checkRole(req);
    return this.service.createTenant(data, req.user);
  }

  @Patch('tenants/:id')
  updateTenant(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.checkRole(req);
    return this.service.updateTenant(id, data, req.user);
  }

  @Patch('tenants/:id/status')
  updateStatus(@Req() req: AuthReq, @Param('id') id: string, @Body() data: { status: string }) {
    this.checkRole(req);
    return this.service.updateTenantStatus(id, data ? data.status : '', req.user);
  }

  @Delete('tenants/:id')
  deleteTenant(@Req() req: AuthReq, @Param('id') id: string, @Query('confirm') confirm: string) {
    this.checkRole(req);
    return this.service.deleteTenant(id, confirm, req.user);
  }

  // ----- Users -----
  @Get('users')
  getUsers(@Req() req: AuthReq, @Query('tenantId') tenantId?: string) {
    this.checkRole(req);
    return this.service.getAllUsers(tenantId);
  }

  @Patch('users/:id')
  updateUser(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.checkRole(req);
    return this.service.updateUser(id, data, req.user);
  }

  @Delete('users/:id')
  deleteUser(@Req() req: AuthReq, @Param('id') id: string) {
    this.checkRole(req);
    return this.service.deleteUser(id, req.user);
  }

  // ----- Revenue / Plans -----
  @Get('revenue')
  getRevenue(@Req() req: AuthReq) { this.checkRole(req); return this.service.getRevenue(); }

  @Get('plans')
  getPlans(@Req() req: AuthReq) { this.checkRole(req); return this.service.getSubscriptionPlans(); }

  @Post('plans')
  createPlan(@Req() req: AuthReq, @Body() data: any) {
    this.checkRole(req);
    return this.service.createPlan(data);
  }

  @Patch('plans/:id')
  updatePlan(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.checkRole(req);
    return this.service.updatePlan(id, data);
  }

  @Delete('plans/:id')
  deletePlan(@Req() req: AuthReq, @Param('id') id: string) {
    this.checkRole(req);
    return this.service.deletePlan(id);
  }
}