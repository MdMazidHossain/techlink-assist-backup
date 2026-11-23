import { Controller, Get, Post, Patch, Body, Param, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { TicketsService } from './tickets.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PrismaService } from '../prisma/prisma.service';

@Controller('tickets')
@UseGuards(JwtAuthGuard, TenantGuard)
export class TicketsController {
  constructor(
    private readonly ticketsService: TicketsService,
    private readonly prisma: PrismaService,
  ) {}

  // GET /tickets?createdByMe=true   -> tickets I created
  // GET /tickets?assignedToMe=true  -> tickets assigned to me by someone else
  @Get()
  findAll(
    @Req() req: Request & { user: any },
    @Query('createdByMe') createdByMe?: string,
    @Query('assignedToMe') assignedToMe?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('target') target?: string,
  ) {
    return this.ticketsService.findAll(req.user.tenantId, req.user.userId, req.user.role, {
      createdByMe: createdByMe === 'true',
      assignedToMe: assignedToMe === 'true',
      search,
      status,
      priority,
      target,
    });
  }

  // GET /tickets/departments -> departments from Organization (employee New Ticket form)
  @Get('departments')
  listDepartments(@Req() req: Request & { user: any }) {
    return this.ticketsService.listDepartments(req.user.tenantId);
  }

  // GET /tickets/departments/:id/members  (:id = department id, or "all")
  @Get('departments/:id/members')
  getDepartmentMembers(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.ticketsService.getDepartmentMembers(req.user.tenantId, id, req.user.userId);
  }

  @Get('stats')
  getStats(@Req() req: Request & { user: any }) {
    return this.ticketsService.getStats(req.user.tenantId, req.user.userId, req.user.role);
  }

  @Get('detailed-stats')
  getDetailedStats(@Req() req: Request & { user: any }) {
    return this.ticketsService.getDetailedStats(req.user.tenantId, req.user.userId, req.user.role);
  }

  @Get('technicians')
  getTechnicians(@Req() req: Request & { user: any }) {
    return this.ticketsService.getTechnicians(req.user.tenantId);
  }

  @Get(':id')
  findOne(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.ticketsService.findOne(req.user.tenantId, id, {
      userId: req.user.userId,
      role: req.user.role,
    });
  }

  @Post()
  create(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.ticketsService.create(req.user.tenantId, req.user.userId, data);
  }

  @Patch(':id/assign')
  assign(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { assignedToId: string }) {
    return this.ticketsService.assign(req.user.tenantId, id, data.assignedToId, req.user.userId);
  }

  @Patch(':id/status')
  updateStatus(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { status: string }) {
    return this.ticketsService.updateStatus(req.user.tenantId, id, data.status, req.user.userId);
  }

  @Post(':id/comments')
  addComment(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { message: string; isInternal?: boolean }) {
    return this.ticketsService.addComment(req.user.tenantId, id, req.user.userId, data.message, data.isInternal || false);
  }
}