import { Controller, Get, Post, Patch, Body, Param, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { SupportService } from './support.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('support')
@UseGuards(JwtAuthGuard)
export class SupportController {
  constructor(private readonly service: SupportService) {}

  // ========== TENANT ADMIN (Create & View Own) ==========
  @Post('tickets')
  @UseGuards(TenantGuard)
  createTicket(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.service.createTicket(req.user.tenantId, req.user, data);
  }

  @Get('my-tickets')
  @UseGuards(TenantGuard)
  getMyTickets(@Req() req: Request & { user: any }) {
    return this.service.getMyTickets(req.user.tenantId, req.user.userId);
  }

  // ========== SUPER ADMIN (View All) ==========
  @Get('all-tickets')
  getAllTickets(@Req() req: Request & { user: any }) {
    if (req.user.role !== 'SUPER_ADMIN') throw new Error('Forbidden');
    return this.service.getAllTickets();
  }

  @Get('tickets/:id')
  getTicket(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.getTicket(id);
  }

  @Post('tickets/:id/message')
  addMessage(
    @Req() req: Request & { user: any },
    @Param('id') id: string,
    @Body() data: { message: string },
  ) {
    const senderRole = req.user.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'TENANT';
    return this.service.addMessage(id, senderRole, req.user.email, data.message);
  }

  @Patch('tickets/:id/status')
  updateStatus(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { status: string }) {
    if (req.user.role !== 'SUPER_ADMIN') throw new Error('Forbidden');
    return this.service.updateStatus(id, data.status);
  }
}
