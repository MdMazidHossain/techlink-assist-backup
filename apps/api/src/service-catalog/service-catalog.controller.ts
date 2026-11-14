import { Controller, Get, Post, Patch, Delete, Body, Param, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { ServiceCatalogService } from './service-catalog.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/guards/permissions.guard';

type AuthReq = Request & { user: any };

@Controller('service-catalog')
@UseGuards(JwtAuthGuard, TenantGuard)
export class ServiceCatalogController {
  constructor(private readonly service: ServiceCatalogService) {}

  // ----- Catalog items -----
  @Get()
  getCatalog(@Req() req: AuthReq) {
    return this.service.getCatalog(req.user.tenantId);
  }

  @Post()
  createItem(@Req() req: AuthReq, @Body() data: any) {
    return this.service.createCatalogItem(req.user.tenantId, req.user, data);
  }

  @Patch(':id')
  updateItem(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    return this.service.updateCatalogItem(req.user.tenantId, req.user, id, data);
  }

  @Delete(':id')
  deleteItem(@Req() req: AuthReq, @Param('id') id: string) {
    return this.service.deleteCatalogItem(req.user.tenantId, req.user, id);
  }

  // ----- Requests -----
  @Get('requests')
  getRequests(@Req() req: AuthReq) {
    return this.service.getRequests(req.user.tenantId, req.user);
  }

  @Post('requests')
  @UseGuards(PermissionsGuard)
  @RequirePermissions('request_service')
  createRequest(@Req() req: AuthReq, @Body() data: any) {
    return this.service.createRequest(req.user.tenantId, req.user, data);
  }

  @Patch('requests/:id/approve')
  approveRequest(@Req() req: AuthReq, @Param('id') id: string) {
    return this.service.approveRequest(req.user.tenantId, id, req.user);
  }

  @Patch('requests/:id/reject')
  rejectRequest(@Req() req: AuthReq, @Param('id') id: string, @Body() data: { reason: string }) {
    return this.service.rejectRequest(req.user.tenantId, id, req.user, data ? data.reason : '');
  }

  @Patch('requests/:id/status')
  updateStatus(@Req() req: AuthReq, @Param('id') id: string, @Body() data: { status: string }) {
    return this.service.updateStatus(req.user.tenantId, id, req.user, data ? data.status : '');
  }
}