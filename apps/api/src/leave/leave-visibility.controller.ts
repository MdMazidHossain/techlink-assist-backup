import { Controller, Get, Put, Body, Param, Req, UseGuards, ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

type AuthReq = Request & { user: any };

// Per-employee switch: who is allowed to see his/her own leave balance
@Controller('leave-visibility')
@UseGuards(JwtAuthGuard, TenantGuard)
export class LeaveVisibilityController {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  private assertAdmin(req: AuthReq) {
    const role = req.user.role;
    if (role !== 'COMPANY_ADMIN' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Company Admin can do this');
    }
  }

  @Get()
  async list(@Req() req: AuthReq) {
    this.assertAdmin(req);
    const users = await this.prisma.user.findMany({
      where: { tenantId: req.user.tenantId, status: 'ACTIVE', role: { in: ['EMPLOYEE', 'TECHNICIAN'] } },
      select: { id: true, firstName: true, lastName: true, email: true, role: true, canViewLeaveBalance: true },
      orderBy: { firstName: 'asc' },
    });
    return users.map((u) => ({
      userId: u.id,
      name: u.firstName + ' ' + u.lastName,
      email: u.email,
      role: u.role,
      canViewLeaveBalance: u.canViewLeaveBalance,
    }));
  }

  // must be declared before ':userId'
  @Put('all')
  async setAll(@Req() req: AuthReq, @Body() data: any) {
    this.assertAdmin(req);
    if (!data || typeof data.value !== 'boolean') throw new BadRequestException('value must be true or false');
    const res = await this.prisma.user.updateMany({
      where: { tenantId: req.user.tenantId, status: 'ACTIVE', role: { in: ['EMPLOYEE', 'TECHNICIAN'] } },
      data: { canViewLeaveBalance: data.value },
    });
    await this.audit.log({
      tenantId: req.user.tenantId,
      userId: req.user.userId,
      userEmail: req.user.email,
      action: 'LEAVE_VISIBILITY_UPDATED',
      entity: 'User',
      changes: { scope: 'all', value: data.value, count: res.count },
    });
    return { updated: res.count };
  }

  @Put(':userId')
  async setOne(@Req() req: AuthReq, @Param('userId') userId: string, @Body() data: any) {
    this.assertAdmin(req);
    if (!data || typeof data.canViewLeaveBalance !== 'boolean') {
      throw new BadRequestException('canViewLeaveBalance must be true or false');
    }
    const u = await this.prisma.user.findFirst({ where: { id: userId, tenantId: req.user.tenantId } });
    if (!u) throw new NotFoundException('Employee not found');
    await this.prisma.user.update({ where: { id: userId }, data: { canViewLeaveBalance: data.canViewLeaveBalance } });
    await this.audit.log({
      tenantId: req.user.tenantId,
      userId: req.user.userId,
      userEmail: req.user.email,
      action: 'LEAVE_VISIBILITY_UPDATED',
      entity: 'User',
      entityId: userId,
      changes: { value: data.canViewLeaveBalance },
    });
    return { userId, canViewLeaveBalance: data.canViewLeaveBalance };
  }
}