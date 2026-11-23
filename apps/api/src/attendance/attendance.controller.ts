import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/guards/permissions.guard';

type AuthReq = Request & { user: any };

@Controller('attendance')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class AttendanceController {
  constructor(private readonly service: AttendanceService) {}

  private assertAdmin(req: AuthReq) {
    const role = req.user.role;
    if (role !== 'COMPANY_ADMIN' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Company Admin can do this');
    }
  }

  // ----- Default settings -----
  @Get('settings')
  getSettings(@Req() req: AuthReq) {
    return this.service.getSettings(req.user.tenantId);
  }

  @Put('settings')
  updateSettings(@Req() req: AuthReq, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.updateSettings(req.user.tenantId, data);
  }

  // ----- Shifts (admin) -----
  @Get('shifts')
  listShifts(@Req() req: AuthReq) {
    this.assertAdmin(req);
    return this.service.listShifts(req.user.tenantId);
  }

  @Post('shifts')
  createShift(@Req() req: AuthReq, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.createShift(req.user.tenantId, data);
  }

  @Put('shifts/:id')
  updateShift(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.updateShift(req.user.tenantId, id, data);
  }

  @Delete('shifts/:id')
  deleteShift(@Req() req: AuthReq, @Param('id') id: string) {
    this.assertAdmin(req);
    return this.service.deleteShift(req.user.tenantId, id);
  }

  // ----- Employee schedules (admin) -----
  @Get('schedules')
  listSchedules(@Req() req: AuthReq) {
    this.assertAdmin(req);
    return this.service.listSchedules(req.user.tenantId);
  }

  @Put('schedules/:userId')
  setSchedule(@Req() req: AuthReq, @Param('userId') userId: string, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.setSchedule(req.user.tenantId, userId, data);
  }

  // ----- Manual attendance edit (admin) -----
  @Put('edit')
  setEdit(@Req() req: AuthReq, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.setEdit(req.user.tenantId, req.user.userId, data);
  }

  @Delete('edit/:userId/:date')
  deleteEdit(@Req() req: AuthReq, @Param('userId') userId: string, @Param('date') date: string) {
    this.assertAdmin(req);
    return this.service.deleteEdit(req.user.tenantId, userId, date, req.user.userId);
  }

  // ----- Holidays -----
  @Get('holidays')
  listHolidays(@Req() req: AuthReq, @Query('year') year?: string) {
    return this.service.listHolidays(req.user.tenantId, year);
  }

  @Post('holidays')
  createHoliday(@Req() req: AuthReq, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.createHoliday(req.user.tenantId, data);
  }

  @Delete('holidays/:id')
  deleteHoliday(@Req() req: AuthReq, @Param('id') id: string) {
    this.assertAdmin(req);
    return this.service.deleteHoliday(req.user.tenantId, id);
  }

  // ----- Employee: clock in / out -----
  @Get('today')
  @RequirePermissions('USE_ATTENDANCE')
  today(@Req() req: AuthReq) {
    return this.service.getToday(req.user.tenantId, req.user.userId);
  }

  @Post('clock-in')
  @RequirePermissions('USE_ATTENDANCE')
  clockIn(@Req() req: AuthReq, @Body() data: any) {
    return this.service.clockIn(req.user.tenantId, req.user.userId, data ? data.location : undefined);
  }

  @Post('clock-out')
  @RequirePermissions('USE_ATTENDANCE')
  clockOut(@Req() req: AuthReq, @Body() data: any) {
    return this.service.clockOut(req.user.tenantId, req.user.userId, data ? data.location : undefined);
  }

  @Get('my')
  @RequirePermissions('USE_ATTENDANCE')
  my(@Req() req: AuthReq, @Query('month') month?: string) {
    return this.service.getMyMonth(req.user.tenantId, req.user.userId, month);
  }

  // ----- One employee, whole month (HR "View Details") -----
  @Get('employee/:userId/monthly')
  @RequirePermissions('VIEW_ATTENDANCE_REPORTS')
  employeeMonthly(
    @Req() req: AuthReq,
    @Param('userId') userId: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return this.service.getEmployeeMonth(req.user.tenantId, userId, month, year);
  }

  // ----- Reports -----
  @Get('report/daily')
  @RequirePermissions('VIEW_ATTENDANCE_REPORTS')
  daily(@Req() req: AuthReq, @Query('date') date?: string, @Query('search') search?: string, @Query('status') status?: string) {
    return this.service.getDailyReport(req.user.tenantId, date, search, status);
  }

  @Get('report/monthly')
  @RequirePermissions('VIEW_ATTENDANCE_REPORTS')
  monthly(@Req() req: AuthReq, @Query('month') month?: string, @Query('search') search?: string) {
    return this.service.getMonthlyReport(req.user.tenantId, month, search);
  }
}