import { Body, Controller, Get, Post, Req, Res, UploadedFile, UseGuards, UseInterceptors, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { assertWrite, str } from './isp.util';
import { IspSyncService } from './isp-sync.service';

type AuthReq = Request & { user: any };

@Controller('isp')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_SUBSCRIBERS')
export class IspSyncController {
  constructor(private readonly svc: IspSyncService) {}

  // Step 1 of "Sync Users from MikroTik": read the router and show what would be imported
  @Post('sync/preview')
  preview(@Req() req: AuthReq, @Body() body: any) {
    assertWrite(req);
    return this.svc.preview(req.user.tenantId, str(body && body.routerId), body && body.mapping);
  }

  // Step 2: really save the new subscribers
  @Post('sync/confirm')
  confirm(@Req() req: AuthReq, @Body() body: any) {
    assertWrite(req);
    return this.svc.confirm(req.user.tenantId, str(body && body.routerId), body && body.mapping, !!(body && body.saveMapping));
  }

  @Post('customer-codes/assign')
  assignCodes(@Req() req: AuthReq) {
    assertWrite(req);
    return this.svc.assignMissing(req.user.tenantId);
  }

  @Get('import/template')
  template(@Req() req: AuthReq, @Res() res: Response) {
    assertWrite(req);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="subscriber-import-template.csv"');
    res.send(this.svc.templateCsv());
  }

  @Post('import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  importCsv(@Req() req: AuthReq, @UploadedFile() file: any, @Body() body: any) {
    assertWrite(req);
    if (!file || !file.buffer) throw new BadRequestException('Please choose a CSV file');
    return this.svc.importCsv(req.user.tenantId, file.buffer, {
      routerId: str(body && body.routerId),
      defaultPackageId: str(body && body.defaultPackageId),
    });
  }
}