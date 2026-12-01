import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, Req, Res, UploadedFile, UseInterceptors, UseGuards,
  ConflictException, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { Request } from 'express';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ModulesService } from '../modules/modules.service';
import { ALL_MODULES } from '../modules/modules.constants';
import { ALL_PERMISSIONS, DEFAULT_BASE_PERMISSIONS } from '../auth/permissions.constants';
import { permissionAllowed } from '../auth/permission-modules';
import * as bcrypt from 'bcrypt';

type AuthReq = Request & { user: any };

const CREATABLE_ROLES = ['EMPLOYEE', 'TECHNICIAN', 'COMPANY_ADMIN'];
const USER_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'];
const VALID_PERMISSION_KEYS: string[] = ALL_PERMISSIONS.map((p) => p.key);
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  status: true,
  permissions: true,
  departmentId: true,
  designationId: true,
  branchId: true,
  managerId: true,
  canViewLeaveBalance: true,
  employeeId: true,
  supervisorId: true,
  exemptFromAttendance: true,
};

@Controller('users')
@UseGuards(JwtAuthGuard, TenantGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly modulesService: ModulesService,
    private readonly prisma: PrismaService,
  ) {}

  // ---------- helpers ----------
  private isAdmin(user: any): boolean {
    return user.role === 'COMPANY_ADMIN' || user.role === 'SUPER_ADMIN';
  }

  private async actorPermissions(user: any): Promise<string[]> {
    const u = await this.prisma.user.findUnique({ where: { id: user.userId }, select: { permissions: true } });
    return u && Array.isArray(u.permissions) ? (u.permissions as any[]).map((x: any) => String(x)) : [];
  }

  private async assertCan(user: any, key: string, message: string) {
    if (this.isAdmin(user)) return;
    const perms = await this.actorPermissions(user);
    if (perms.indexOf(key) === -1) throw new ForbiddenException(message);
  }

  // keeps only permission keys that really exist
  private cleanPermissions(v: any): string[] | null {
    if (!Array.isArray(v)) return null;
    const out: string[] = [];
    v.forEach((k: any) => {
      const s = String(k);
      if (VALID_PERMISSION_KEYS.indexOf(s) !== -1 && out.indexOf(s) === -1) out.push(s);
    });
    return out;
  }

  // a non-admin can only hand out permissions that he/she has; permissions he/she lacks stay untouched
  private async limitToActor(user: any, wanted: string[], existing: string[] = []): Promise<string[]> {
    if (this.isAdmin(user)) return wanted;
    const mine = await this.actorPermissions(user);
    const out: string[] = [];
    existing.forEach((p) => { if (mine.indexOf(p) === -1 && out.indexOf(p) === -1) out.push(p); });
    wanted.forEach((p) => { if (mine.indexOf(p) !== -1 && out.indexOf(p) === -1) out.push(p); });
    return out;
  }

  private async isLastActiveAdmin(target: any): Promise<boolean> {
    if (target.role !== 'COMPANY_ADMIN') return false;
    const others = await this.prisma.user.count({
      where: { tenantId: target.tenantId, role: 'COMPANY_ADMIN', status: 'ACTIVE', id: { not: target.id } },
    });
    return others === 0;
  }

  // ---------- Employee ID / Supervisor helpers ----------
  private cleanEmployeeId(v: any): string | null {
    const s = String(v === undefined || v === null ? '' : v).trim();
    if (!s) return null;
    if (s.length > 40) throw new BadRequestException('Employee ID is too long (max 40 characters)');
    return s;
  }

  private async assertEmployeeIdFree(tenantId: string, employeeId: string | null, exceptId?: string) {
    if (!employeeId) return;
    const dup = await this.prisma.user.findFirst({
      where: { tenantId, employeeId, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });
    if (dup) throw new ConflictException('This Employee ID is already used by another employee');
  }

  private async checkSupervisor(tenantId: string, v: any): Promise<string | null> {
    const id = String(v === undefined || v === null ? '' : v).trim();
    if (!id) return null;
    const s = await this.prisma.supervisor.findFirst({ where: { id, tenantId }, select: { id: true } });
    if (!s) throw new BadRequestException('Selected supervisor was not found');
    return s.id;
  }

  // ---------- routes ----------
  // GET /users?search=...&department=...
  @Get()
  findAll(@Req() req: AuthReq, @Query('search') search?: string, @Query('department') department?: string) {
    return this.usersService.findAll(req.user.tenantId, search, department);
  }

  // The supervisor assigned to the logged-in user (used by the Leave Apply form)
  @Get('me/supervisor')
  async getMySupervisor(@Req() req: AuthReq) {
    const me = await this.prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { supervisor: { select: { id: true, name: true, email: true } } },
    });
    const total = await this.prisma.supervisor.count({ where: { tenantId: req.user.tenantId } });
    return { supervisor: me && me.supervisor ? me.supervisor : null, hasSupervisors: total > 0 };
  }

  // The features (modules) of the logged-in user's company. The sidebar uses this list.
  @Get('me/features')
  async getMyFeatures(@Req() req: AuthReq) {
    if (req.user.role === 'SUPER_ADMIN') return { planType: 'CUSTOM', features: ALL_MODULES };
    const info = await this.modulesService.forTenant(req.user.tenantId);
    return { planType: info.planType, features: info.modules };
  }
  @Get('permissions-list')
  async getPermissionsList(@Req() req: AuthReq) {
    const info = req.user.role === 'SUPER_ADMIN' ? null : await this.modulesService.forTenant(req.user.tenantId);
    const hasIsp = !info || info.modules.some((m) => m.indexOf('ISP_') === 0);
    return ALL_PERMISSIONS.filter((p) => !info || permissionAllowed(p.category, info.modules));
  }

  @Get('me/permissions')
  async getMyPermissions(@Req() req: AuthReq) {
    const user = await this.prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { role: true, permissions: true, canViewLeaveBalance: true },
    });
    const settings = await this.prisma.attendanceSetting.findUnique({
      where: { tenantId: req.user.tenantId },
      select: { allowEmployeeToViewPayslip: true },
    });
    const canViewPayslip = settings ? settings.allowEmployeeToViewPayslip : true;

    if (user?.role === 'COMPANY_ADMIN' || user?.role === 'SUPER_ADMIN') {
      return {
        permissions: 'ALL',
        role: user.role,
        allPermissions: ALL_PERMISSIONS,
        canViewPayslip: true,
        canViewLeaveBalance: true,
      };
    }

    return {
      permissions: user?.permissions || DEFAULT_BASE_PERMISSIONS,
      role: user?.role,
      allPermissions: ALL_PERMISSIONS,
      canViewPayslip,
      canViewLeaveBalance: !!(user && user.canViewLeaveBalance),
    };
  }

  // CSV template for bulk import (Company Admin only)
  @Get('import-template')
  importTemplate(@Req() req: AuthReq, @Res() res: Response) {
    if (!this.isAdmin(req.user)) throw new ForbiddenException('Only a Company Admin can import employees');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="employee-import-template.csv"');
    res.send(this.usersService.importTemplate());
  }

  // Bulk import employees from a CSV file (form field "file", optional "commonPassword")
  @Post('import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  importEmployees(@Req() req: AuthReq, @UploadedFile() file: any, @Body() body: any) {
    if (!this.isAdmin(req.user)) throw new ForbiddenException('Only a Company Admin can import employees');
    if (!file || !file.buffer) throw new BadRequestException('Please choose a CSV file');
    return this.usersService.importEmployees(
      req.user.tenantId,
      file.buffer,
      String(body && body.commonPassword ? body.commonPassword : ''),
    );
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() data: any) {
    await this.assertCan(req.user, 'create_employee', 'You are not allowed to add employees');
    data = data || {};

    const email = String(data.email || '').trim();
    if (!EMAIL_RX.test(email)) throw new BadRequestException('A valid email address is required');
    const password = String(data.password || '');
    if (password.length < 8) throw new BadRequestException('Password must be at least 8 characters');
    const firstName = String(data.firstName || '').trim();
    const lastName = String(data.lastName || '').trim();
    if (!firstName || !lastName) throw new BadRequestException('First name and last name are required');

    const role = data.role ? String(data.role) : 'EMPLOYEE';
    if (role === 'SUPER_ADMIN') throw new ConflictException('Cannot create Super Admin');
    if (CREATABLE_ROLES.indexOf(role) === -1) throw new BadRequestException('Invalid role');
    if (role === 'COMPANY_ADMIN' && !this.isAdmin(req.user)) {
      throw new ForbiddenException('Only a Company Admin can create a Company Admin');
    }

    // login looks users up by email only, so an email must be unique across all companies
    const existing = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existing) throw new ConflictException('Email already exists');

    const employeeId = this.cleanEmployeeId(data.employeeId);
    await this.assertEmployeeIdFree(req.user.tenantId, employeeId);
    const supervisorId = await this.checkSupervisor(req.user.tenantId, data.supervisorId);

    const exemptFromAttendance = data.exemptFromAttendance === true;
    if (exemptFromAttendance && !this.isAdmin(req.user)) {
      throw new ForbiddenException('Only a Company Admin can exempt an employee from Check-In/Check-Out');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    let permissions: string[] = [];
    if (role !== 'COMPANY_ADMIN') {
      const cleaned = this.cleanPermissions(data.permissions);
      permissions = await this.limitToActor(req.user, cleaned === null ? [...DEFAULT_BASE_PERMISSIONS] : cleaned);
    }

    try {
      return await this.prisma.user.create({
        data: {
          tenantId: req.user.tenantId,
          email,
          passwordHash,
          firstName,
          lastName,
          role: role as any,
          status: 'ACTIVE',
          permissions,
          departmentId: data.departmentId || null,
          designationId: data.designationId || null,
          branchId: data.branchId || null,
          managerId: data.managerId || null,
          employeeId,
          supervisorId,
          exemptFromAttendance,
        },
        select: USER_SELECT,
      });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('Email already exists');
      throw e;
    }
  }

  @Patch(':id')
  async update(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    data = data || {};
    const actorAdmin = this.isAdmin(req.user);

    const user = await this.prisma.user.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === 'SUPER_ADMIN') throw new ConflictException('Cannot modify Super Admin');

    if (!actorAdmin) {
      await this.assertCan(req.user, 'edit_employee', 'You are not allowed to edit employees');
      if (user.id === req.user.userId) throw new ForbiddenException('Use your profile page to change your own details');
      if (user.role === 'COMPANY_ADMIN') throw new ForbiddenException('Only a Company Admin can change a Company Admin');
    }
    const isSelf = user.id === req.user.userId;

    const upd: any = {};
    if (data.firstName) upd.firstName = String(data.firstName).trim();
    if (data.lastName) upd.lastName = String(data.lastName).trim();

    let newRole: string = user.role;
    if (data.role !== undefined && data.role !== user.role) {
      const r = String(data.role);
      if (r === 'SUPER_ADMIN') throw new ConflictException('Cannot create Super Admin');
      if (CREATABLE_ROLES.indexOf(r) === -1) throw new BadRequestException('Invalid role');
      if (isSelf) throw new ForbiddenException('You cannot change your own role');
      if (r === 'COMPANY_ADMIN' && !actorAdmin) throw new ForbiddenException('Only a Company Admin can make a Company Admin');
      upd.role = r;
      newRole = r;
    }

    if (data.status !== undefined && data.status !== user.status) {
      const s = String(data.status);
      if (USER_STATUSES.indexOf(s) === -1) throw new BadRequestException('Invalid status');
      if (isSelf) throw new ForbiddenException('You cannot change your own status');
      upd.status = s;
    }

    const losingAdmin =
      user.role === 'COMPANY_ADMIN' &&
      ((upd.role && upd.role !== 'COMPANY_ADMIN') || (upd.status && upd.status !== 'ACTIVE'));
    if (losingAdmin && user.status === 'ACTIVE' && (await this.isLastActiveAdmin(user))) {
      throw new BadRequestException('This is the last active Company Admin. Make another user Company Admin first.');
    }

    if (data.password) {
      const pw = String(data.password);
      if (pw.length < 8) throw new BadRequestException('Password must be at least 8 characters');
      upd.passwordHash = await bcrypt.hash(pw, 10);
    }

    if (data.permissions !== undefined) {
      const cleaned = this.cleanPermissions(data.permissions);
      if (cleaned === null) throw new BadRequestException('Permissions must be a list');
      if (newRole === 'COMPANY_ADMIN') {
        upd.permissions = [];
      } else {
        const existingPerms = Array.isArray(user.permissions) ? (user.permissions as any[]).map((x: any) => String(x)) : [];
        upd.permissions = await this.limitToActor(req.user, cleaned, existingPerms);
      }
    } else if (upd.role && upd.role !== 'COMPANY_ADMIN' && user.role === 'COMPANY_ADMIN') {
      upd.permissions = [...DEFAULT_BASE_PERMISSIONS];
    }

    if (data.departmentId !== undefined) upd.departmentId = data.departmentId || null;
    if (data.designationId !== undefined) upd.designationId = data.designationId || null;
    if (data.branchId !== undefined) upd.branchId = data.branchId || null;
    if (data.managerId !== undefined) upd.managerId = data.managerId || null;
    if (data.employeeId !== undefined) {
      const eid = this.cleanEmployeeId(data.employeeId);
      await this.assertEmployeeIdFree(req.user.tenantId, eid, id);
      upd.employeeId = eid;
    }
    if (data.supervisorId !== undefined) {
      upd.supervisorId = await this.checkSupervisor(req.user.tenantId, data.supervisorId);
    }

    if (data.exemptFromAttendance !== undefined) {
      const exempt = data.exemptFromAttendance === true;
      if (exempt !== user.exemptFromAttendance) {
        if (!actorAdmin) throw new ForbiddenException('Only a Company Admin can change the Check-In/Check-Out exemption');
        upd.exemptFromAttendance = exempt;
      }
    }

    return this.prisma.user.update({ where: { id }, data: upd, select: USER_SELECT });
  }

  @Delete(':id')
  async delete(@Req() req: AuthReq, @Param('id') id: string) {
    const user = await this.prisma.user.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.id === req.user.userId) throw new ConflictException('Cannot delete yourself');
    if (user.role === 'SUPER_ADMIN') throw new ConflictException('Cannot delete Super Admin');

    await this.assertCan(req.user, 'delete_employee', 'You are not allowed to delete employees');

    if (user.role === 'COMPANY_ADMIN') {
      if (!this.isAdmin(req.user)) throw new ForbiddenException('Only a Company Admin can delete a Company Admin');
      if (user.status === 'ACTIVE' && (await this.isLastActiveAdmin(user))) {
        throw new BadRequestException('This is the last active Company Admin and cannot be deleted');
      }
    }

    // LeaveBalance has no database relation to User, so its rows are cleaned here
    // These tables keep the user id WITHOUT a database relation, so they are cleaned here.
    // Everything that has a relation (attendance, payslips, schedule, notifications, the user's own tickets...) is removed by the database itself.
    try {
      await this.prisma.$transaction([
        this.prisma.leaveBalance.deleteMany({ where: { userId: id } }),
        this.prisma.leaveRequest.deleteMany({ where: { tenantId: user.tenantId, userId: id } }),
        this.prisma.payrollAdjustment.deleteMany({ where: { userId: id } }),
        this.prisma.attendanceCorrectionRequest.deleteMany({ where: { userId: id } }),
        this.prisma.serviceRequest.deleteMany({ where: { requestedById: id } }),
        this.prisma.inventoryRequest.deleteMany({ where: { userId: id } }),
        this.prisma.user.delete({ where: { id } }),
      ]);
    } catch (e: any) {
      console.error('User delete failed for ' + id + ':', e && e.message ? e.message : e);
      throw new ConflictException('Could not delete this employee' + (e && e.code ? ' (' + e.code + ')' : '') + '. Check the API log for details.');
    }
    return { message: 'User deleted successfully' };
  }
}