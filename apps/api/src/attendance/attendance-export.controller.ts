import { Controller, Get, Param, Query, Req, Res, UseGuards, BadRequestException } from '@nestjs/common';
import { Request, Response } from 'express';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PermissionsGuard, RequirePermissions } from '../auth/guards/permissions.guard';
import { buildDailyTable, buildMonthlyTable, buildCsv, buildPdf, ReportTable } from './attendance.export';
import { toLocal } from './attendance.utils';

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

  @Get('employee/:userId/monthly')
  @RequirePermissions('VIEW_ATTENDANCE_REPORTS')
  async employeeMonthly(
    @Req() req: AuthReq,
    @Res() res: Response,
    @Param('userId') userId: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('format') format?: string,
  ) {
    const fmt = this.pickFormat(format);
    const settings = await this.service.getSettings(req.user.tenantId);
    const off = settings.timezoneOffsetMinutes;
    const data = await this.service.getEmployeeMonth(req.user.tenantId, userId, month, year);

    const labels: Record<string, string> = {
      PRESENT: 'Present', LATE: 'Late', ON_LEAVE: 'On Leave', UNPAID_LEAVE: 'Unpaid Leave',
      ABSENT: 'Absent', HOLIDAY: 'Holiday', WEEKLY_OFF: 'Weekly Off', PENDING: 'Pending', EXEMPT: 'Exempt',
    };
    const p2 = (n: number) => String(n).padStart(2, '0');
    const clock = (v: any) => {
      if (!v) return '';
      const d = new Date(v);
      if (isNaN(d.getTime())) return '';
      const l = toLocal(off, d);
      return p2(l.getUTCHours()) + ':' + p2(l.getUTCMinutes());
    };
    const worked = (min: any) => {
      const n = Number(min) || 0;
      return n > 0 ? Math.floor(n / 60) + 'h ' + (n % 60) + 'm' : '';
    };
    const place = (d: any) => {
      const a = d.clockInLocation ? 'In: ' + d.clockInLocation : '';
      const b = d.clockOutLocation ? 'Out: ' + d.clockOutLocation : '';
      return [a, b].filter((x) => x).join(' | ');
    };

    const s: any = data.summary || {};
    const table: ReportTable = {
      title: 'Attendance Details - ' + data.employee.name + ' - ' + data.month,
      subtitle:
        'Working days: ' + data.totalWorkingDays +
        '   Present: ' + (s.present || 0) +
        '   Late: ' + (s.late || 0) +
        '   On Leave: ' + (s.onLeave || 0) +
        '   Unpaid: ' + (s.unpaidLeave || 0) +
        '   Absent: ' + (s.absent || 0),
      headers: ['Date', 'Status', 'Clock In', 'Clock Out', 'Late (min)', 'Worked', 'Location', 'Note'],
      widths: [66, 70, 55, 55, 50, 60, 300, 106],
      rows: (data.days || []).map((d: any) => [
        d.date,
        labels[d.status] || d.status,
        clock(d.clockIn),
        clock(d.clockOut),
        d.lateMinutes > 0 ? d.lateMinutes : '',
        worked(d.workedMinutes),
        place(d),
        (d.edited ? '[Edited] ' : '') + (d.note || ''),
      ]),
    };
    const safe = String(data.employee.name || 'employee').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'employee';
    await this.send(res, table, fmt, 'attendance-' + safe + '-' + data.month);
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