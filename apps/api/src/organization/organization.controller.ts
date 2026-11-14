import { Controller, Get, Post, Patch, Delete, Body, Param, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { OrganizationService } from './organization.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('organization')
@UseGuards(JwtAuthGuard, TenantGuard)
export class OrganizationController {
  constructor(private readonly service: OrganizationService) {}

  // DEPARTMENTS
  @Get('departments')
  getDepartments(@Req() req: Request & { user: any }) {
    return this.service.getDepartments(req.user.tenantId);
  }

  @Post('departments')
  createDepartment(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.service.createDepartment(req.user.tenantId, data);
  }

  @Patch('departments/:id')
  updateDepartment(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: any) {
    return this.service.updateDepartment(req.user.tenantId, id, data);
  }

  @Delete('departments/:id')
  deleteDepartment(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.deleteDepartment(req.user.tenantId, id);
  }

  // DESIGNATIONS
  @Get('designations')
  getDesignations(@Req() req: Request & { user: any }) {
    return this.service.getDesignations(req.user.tenantId);
  }

  @Post('designations')
  createDesignation(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.service.createDesignation(req.user.tenantId, data);
  }

  @Patch('designations/:id')
  updateDesignation(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: any) {
    return this.service.updateDesignation(req.user.tenantId, id, data);
  }

  @Delete('designations/:id')
  deleteDesignation(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.deleteDesignation(req.user.tenantId, id);
  }

  // BRANCHES
  @Get('branches')
  getBranches(@Req() req: Request & { user: any }) {
    return this.service.getBranches(req.user.tenantId);
  }

  @Post('branches')
  createBranch(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.service.createBranch(req.user.tenantId, data);
  }

  @Patch('branches/:id')
  updateBranch(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: any) {
    return this.service.updateBranch(req.user.tenantId, id, data);
  }

  @Delete('branches/:id')
  deleteBranch(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.deleteBranch(req.user.tenantId, id);
  }

  // EMPLOYEE DIRECTORY
  @Get('directory')
  getDirectory(@Req() req: Request & { user: any }) {
    return this.service.getEmployeeDirectory(req.user.tenantId);
  }
}
