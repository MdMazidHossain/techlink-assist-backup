import { Controller, Get, Post, Put, Patch, Body, Param, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { PayrollService } from './payroll.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/guards/permissions.guard';

type AuthReq = Request & { user: any };

@Controller('payroll')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class PayrollController {
  constructor(private readonly service: PayrollService) {}

  // ----- Employee self-service (any logged-in user, own slips only) -----
  @Get('my')
  my(@Req() req: AuthReq) {
    return this.service.myPayslips(req.user.tenantId, req.user);
  }

  @Get(':id/download')
  async download(@Req() req: AuthReq, @Param('id') id: string, @Res() res: any) {
    const { html } = await this.service.getSlipHtml(req.user.tenantId, id, req.user);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(html);
  }

  @Get(':id/pdf')
  async pdf(@Req() req: AuthReq, @Param('id') id: string, @Res() res: any) {
    const { pdf, filename } = await this.service.getSlipPdf(req.user.tenantId, id, req.user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="' + filename + '"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdf);
  }

  // ----- Payroll management (Admin or MANAGE_PAYROLL) -----
  @Get('export')
  @RequirePermissions('MANAGE_PAYROLL')
  async exportSheet(@Req() req: AuthReq, @Query('month') month: string, @Res() res: any) {
    const csv = await this.service.exportCsv(req.user.tenantId, month);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(csv);
  }

  @Get('salary-structure')
  @RequirePermissions('MANAGE_PAYROLL')
  salaryStructure(@Req() req: AuthReq) {
    return this.service.getSalaryStructure(req.user.tenantId);
  }

  @Put('salary/:userId')
  @RequirePermissions('MANAGE_PAYROLL')
  setSalary(@Req() req: AuthReq, @Param('userId') userId: string, @Body() data: any) {
    return this.service.setSalary(req.user.tenantId, userId, data);
  }

  @Post('generate')
  @RequirePermissions('MANAGE_PAYROLL')
  generate(@Req() req: AuthReq, @Body() data: any) {
    return this.service.generate(req.user.tenantId, data ? data.month : undefined);
  }

  @Get('list')
  @RequirePermissions('MANAGE_PAYROLL')
  list(@Req() req: AuthReq, @Query('month') month?: string, @Query('search') search?: string, @Query('status') status?: string) {
    return this.service.list(req.user.tenantId, month, search, status);
  }

  @Patch(':id/bonus')
  @RequirePermissions('MANAGE_PAYROLL')
  setBonus(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    return this.service.setBonus(req.user.tenantId, id, data ? data.bonus : undefined);
  }

  @Patch(':id/overtime')
  @RequirePermissions('MANAGE_PAYROLL')
  setOvertime(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    return this.service.setOvertime(req.user.tenantId, id, data ? data.hours : undefined);
  }

  @Patch(':id/deduction')
  @RequirePermissions('MANAGE_PAYROLL')
  setDeduction(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    return this.service.setOtherDeduction(req.user.tenantId, id, data ? data.amount : undefined);
  }

  @Patch(':id/adjust')
  @RequirePermissions('MANAGE_PAYROLL')
  adjust(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    return this.service.adjustSlip(req.user.tenantId, id, data);
  }

  @Patch(':id/deductions')
  @RequirePermissions('MANAGE_PAYROLL')
  editDeductions(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    return this.service.editDeductions(req.user.tenantId, id, req.user, data);
  }

  @Post('send-emails')
  @RequirePermissions('MANAGE_PAYROLL')
  sendAll(@Req() req: AuthReq, @Body() data: any) {
    return this.service.sendEmails(req.user.tenantId, data ? data.month : undefined);
  }

  @Post(':id/send-email')
  @RequirePermissions('MANAGE_PAYROLL')
  sendOne(@Req() req: AuthReq, @Param('id') id: string) {
    return this.service.sendEmails(req.user.tenantId, undefined, id);
  }
}