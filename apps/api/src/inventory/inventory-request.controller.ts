import { Controller, Get, Post, Patch, Body, Param, Req, UseGuards, ForbiddenException, HttpException, HttpStatus } from '@nestjs/common';
import { Request } from 'express';
import { InventoryRequestService } from './inventory-request.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PrismaService } from '../prisma/prisma.service';

@Controller('inventory-requests')
@UseGuards(JwtAuthGuard, TenantGuard)
export class InventoryRequestController {
  constructor(
    private readonly service: InventoryRequestService,
    private readonly prisma: PrismaService,
  ) {}

  @Post()
  create(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.service.createRequest(req.user.tenantId, req.user, data);
  }

  @Get()
  getAll(@Req() req: Request & { user: any }) {
    return this.service.getAllRequests(req.user.tenantId, req.user.userId, req.user.role);
  }

  @Patch(':id/approve')
  async approve(@Req() req: Request & { user: any }, @Param('id') id: string) {
    try {
      // Verify role from DB (not just JWT)
      const user = await this.prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { role: true },
      });

      if (user?.role !== 'COMPANY_ADMIN') {
        throw new ForbiddenException('Only Company Admin can approve');
      }

      return await this.service.approveRequest(req.user.tenantId, id, req.user.userId);
    } catch (err: any) {
      if (err instanceof HttpException) throw err;
      throw new HttpException(
        err.message || 'Failed to approve request',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Patch(':id/reject')
  async reject(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { reason: string }) {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { role: true },
      });

      if (user?.role !== 'COMPANY_ADMIN') {
        throw new ForbiddenException('Only Company Admin can reject');
      }

      return await this.service.rejectRequest(req.user.tenantId, id, req.user.userId, data.reason);
    } catch (err: any) {
      if (err instanceof HttpException) throw err;
      throw new HttpException(
        err.message || 'Failed to reject request',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Patch(':id/fulfill')
  async fulfill(@Req() req: Request & { user: any }, @Param('id') id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { role: true },
    });

    if (user?.role !== 'COMPANY_ADMIN') {
      throw new ForbiddenException('Only Company Admin can fulfill');
    }

    return this.service.fulfillRequest(req.user.tenantId, id, req.user.userId);
  }
}
