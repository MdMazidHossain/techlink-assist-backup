import { Controller, Get, Query, Req, Res, UseGuards, BadRequestException } from '@nestjs/common';
import { Request, Response } from 'express';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/guards/permissions.guard';
import { buildDailyTable, buildMonthlyTable, buildCsv, buildPdf, ReportTable } from './attendance.export';

type AuthReq = Request & { user: any };

@Controller('attendance/export')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class AttendanceExportController {
  constructor(private readonly service: AttendanceService) {}

  private pickFormat(format?: string): 'csv' | 'pdf' {
    const f = String(format || 'csv').toLowerCase();
    if (f !== 'csv' && f !== 'pdf') throw new BadRequestException('Format must be csv or pdf');
    return f as 'csv' | 'pdf';
  }

  private async send(res: Response, table: ReportTable, format: 'csv' | 'pdf', baseName: string) {
    if (format === 'csv') {
      const csv = buildCsv(table);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="' + baseName + '.csv"');
      res.send(csv);
      return;
    }
    const pdf = await buildPdf(table);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="' + baseName + '.pdf"');
    res.setHeader('Content-Length', String(pdf.length));
    res.end(pdf);
  }

  @Get('daily')
  @RequirePermissions('VIEW_ATTENDANCE_REPORTS')
  async daily(
    @Req() req: AuthReq,
    @Res() res: Response,
    @Query('date') date?: string,
    @Query('format') format?: string,
  ) {
    const fmt = this.pickFormat(format);
    const settings = await this.service.getSettings(req.user.tenantId);
    const data = await this.service.getDailyReport(req.user.tenantId, date);
    const table = buildDailyTable(data, settings.timezoneOffsetMinutes);
    await this.send(res, table, fmt, 'attendance-daily-' + data.date);
  }

  @Get('monthly')
  @RequirePermissions('VIEW_ATTENDANCE_REPORTS')
  async monthly(
    @Req() req: AuthReq,
    @Res() res: Response,
    @Query('month') month?: string,
    @Query('format') format?: string,
  ) {
    const fmt = this.pickFormat(format);
    const data = await this.service.getMonthlyReport(req.user.tenantId, month);
    const table = buildMonthlyTable(data);
    await this.send(res, table, fmt, 'attendance-monthly-' + data.month);
  }
}