import { Controller, Get, Post, Delete, Body, Param, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { EmailCampaignService } from './email-campaign.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('email-campaigns')
@UseGuards(JwtAuthGuard, TenantGuard)
export class EmailCampaignController {
  constructor(private readonly service: EmailCampaignService) {}

  @Get()
  getAll(@Req() req: Request & { user: any }) {
    return this.service.getAll(req.user.tenantId);
  }

  @Post('preview-recipients')
  previewRecipients(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.service.getRecipientsPreview(req.user.tenantId, data);
  }

  @Get(':id')
  getOne(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.getCampaign(req.user.tenantId, id);
  }

  @Post()
  create(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.service.create(req.user.tenantId, req.user, data);
  }

  @Post(':id/send')
  send(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.sendCampaign(req.user.tenantId, id, req.user);
  }

  @Delete(':id')
  delete(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.deleteCampaign(req.user.tenantId, id);
  }
}
