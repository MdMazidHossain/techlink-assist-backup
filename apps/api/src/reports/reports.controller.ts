import { Controller, Get, Req, UseGuards, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('reports')
@UseGuards(JwtAuthGuard, TenantGuard)
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('tickets')
  getTickets(@Req() req: Request & { user: any }) {
    return this.service.getTicketReport(req.user.tenantId);
  }

  @Get('assets')
  getAssets(@Req() req: Request & { user: any }) {
    return this.service.getAssetReport(req.user.tenantId);
  }

  @Get('technicians')
  getTechnicians(@Req() req: Request & { user: any }) {
    return this.service.getTechnicianReport(req.user.tenantId);
  }

  @Get('devices')
  getDevices(@Req() req: Request & { user: any }) {
    return this.service.getDeviceReport(req.user.tenantId);
  }

  @Get('export/csv')
  async exportCSV(@Req() req: Request & { user: any }, @Res() res: Response) {
    const data = await this.service.getTicketReport(req.user.tenantId);
    const csv = `Total Tickets,Open,In Progress,Resolved,Closed\n${data.total},${data.open},${data.inProgress},${data.resolved},${data.closed}`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="ticket-report.csv"');
    res.send(csv);
  }
}
