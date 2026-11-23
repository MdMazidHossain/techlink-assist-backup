import { Controller, Get, Post, Put, Patch, Delete, Body, Param, Query, Req, Res, UseGuards, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { RecruitmentService } from './recruitment.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

type AuthReq = Request & { user: any };

@Controller('recruitment')
@UseGuards(JwtAuthGuard, TenantGuard)
export class RecruitmentController {
  constructor(private readonly service: RecruitmentService) {}

  private assertAdmin(req: AuthReq) {
    const role = req.user.role;
    if (role !== 'COMPANY_ADMIN' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Company Admin can manage recruitment');
    }
  }

  @Get('circulars')
  list(@Req() req: AuthReq) {
    this.assertAdmin(req);
    return this.service.listCirculars(req.user.tenantId);
  }

  @Post('circulars')
  create(@Req() req: AuthReq, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.createCircular(req.user.tenantId, data);
  }

  @Put('circulars/:id')
  update(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.updateCircular(req.user.tenantId, id, data);
  }

  @Delete('circulars/:id')
  remove(@Req() req: AuthReq, @Param('id') id: string) {
    this.assertAdmin(req);
    return this.service.deleteCircular(req.user.tenantId, id);
  }

  @Get('circulars/:id/applicants')
  applicants(@Req() req: AuthReq, @Param('id') id: string, @Query('status') status?: string, @Query('search') search?: string, @Query('minScore') minScore?: string) {
    this.assertAdmin(req);
    return this.service.listApplicants(req.user.tenantId, id, status, search, minScore);
  }

  @Post('circulars/:id/auto-shortlist')
  autoShortlist(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.autoShortlist(req.user.tenantId, id, data ? data.threshold : undefined);
  }

  @Post('circulars/:id/interview-invites')
  invites(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.sendInvites(req.user.tenantId, id, data || {});
  }

  @Patch('applicants/:id/status')
  setStatus(@Req() req: AuthReq, @Param('id') id: string, @Body() data: any) {
    this.assertAdmin(req);
    return this.service.setApplicantStatus(req.user.tenantId, id, data ? data.status : undefined);
  }

  @Get('applicants/:id/cv')
  async cv(@Req() req: AuthReq, @Param('id') id: string, @Res() res: any) {
    this.assertAdmin(req);
    const f = await this.service.getCvFile(req.user.tenantId, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="' + f.filename + '"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(f.buffer);
  }

  @Get('interview-template')
  template(@Req() req: AuthReq) {
    this.assertAdmin(req);
    return this.service.getTemplate(req.user.tenantId);
  }
}