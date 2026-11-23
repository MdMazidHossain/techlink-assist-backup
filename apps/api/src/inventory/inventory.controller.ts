import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { InventoryService } from './inventory.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('inventory')
@UseGuards(JwtAuthGuard, TenantGuard)
export class InventoryController {
  constructor(private readonly service: InventoryService) {}

  @Get()
  getAll(@Req() req: Request & { user: any }, @Query('search') search?: string, @Query('category') category?: string, @Query('stockStatus') stockStatus?: string) {
    return this.service.getAllItems(req.user.tenantId, search, category, stockStatus);
  }

  @Get('stats')
  getStats(@Req() req: Request & { user: any }) {
    return this.service.getStats(req.user.tenantId);
  }

  @Get('low-stock')
  getLowStock(@Req() req: Request & { user: any }) {
    return this.service.getLowStockItems(req.user.tenantId);
  }

  @Get(':id')
  getOne(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.getItem(req.user.tenantId, id);
  }

  @Post()
  create(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.service.createItem(req.user.tenantId, data);
  }

  @Patch(':id')
  update(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: any) {
    return this.service.updateItem(req.user.tenantId, id, data);
  }

  @Delete(':id')
  delete(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.deleteItem(req.user.tenantId, id);
  }

  @Post(':id/stock-in')
  stockIn(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { quantity: number; notes?: string }) {
    return this.service.stockIn(req.user.tenantId, id, data, req.user);
  }

  @Post(':id/stock-out')
  stockOut(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { quantity: number; notes?: string }) {
    return this.service.stockOut(req.user.tenantId, id, data, req.user);
  }
}
