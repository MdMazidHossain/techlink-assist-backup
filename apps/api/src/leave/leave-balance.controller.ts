import { Controller, Get, Put, Post, Body, Param, Query, Req, Res, UseGuards, ForbiddenException } from '@nestjs/common';
import { Request, Response } from 'express';
import { LeaveBalanceService } from './leave-balance.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

type AuthReq = Request & { user: any };

@Controller('leave-balance')
@UseGuards(JwtAuthGuard, TenantGuard)
export class LeaveBalanceController {
  constructor(private readonly service: LeaveBalanceService) {}

  private assertAdmin(req: AuthReq) {
    const role = req.user.role;
    if (role !== 'COMPANY_ADMIN' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Company Admin can do this');
    }
  }

  @Get()
  list(@Req() req: AuthReq, @Query('year') year?: string) {
    this.assertAdmin(req);
    return this.service.yearBalances(req.user.tenantId, year);
  }

  // Month-wise report of all employees: format = csv (opens in Excel) or pdf. month = 0 -> whole year
  @Get('export')
  async exportMonth(
    @Req() req: AuthReq,
    @Res() res: Response,
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('format') format?: string,
  ) {
    this.assertAdmin(req);
    const out = await this.service.exportMonth(req.user.tenantId, month, year, format);
    res.setHeader('Content-Type', out.contentType);
    res.setHeader('Content-Disposition', 'attachment; filename="' + out.filename + '"');
    res.send(out.buffer);
  }

  // month = 1..12 (month = 0 means the whole year)
  @Get(':userId/details')
  details(
    @Req() req: AuthReq,
    @Param('userId') userId: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    this.assertAdmin(req);
    return this.service.details(req.user.tenantId, userId, month, year);
  }

  @Post(':userId/remind')
  remind(@Req() req: AuthReq, @Param('userId') userId: string, @Query('year') year?: string) {
    this.assertAdmin(req);
    return this.service.remindUser(req.user.tenantId, req.user, userId, year);
  }

  @Put(':id')
  adjust(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.adjust(req.user.tenantId, req.user, id, data);
  }
}