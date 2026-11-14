import { Controller, Get, Patch, Post, Body, Param, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

@Controller('notifications')
@UseGuards(JwtAuthGuard, TenantGuard)
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  findAll(@Req() req: Request & { user: any }) {
    return this.service.findAll(req.user.tenantId, req.user.userId);
  }

  @Get('unread-count')
  getUnreadCount(@Req() req: Request & { user: any }) {
    return this.service.getUnreadCount(req.user.tenantId, req.user.userId);
  }

  @Patch(':id/read')
  markAsRead(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.service.markAsRead(req.user.tenantId, req.user.userId, id);
  }

  @Patch('mark-all-read')
  markAllAsRead(@Req() req: Request & { user: any }) {
    return this.service.markAllAsRead(req.user.tenantId, req.user.userId);
  }

  @Post()
  create(@Req() req: Request & { user: any }, @Body() data: { userId: string; type: string; title: string; message: string; link?: string }) {
    return this.service.create(req.user.tenantId, data.userId, data);
  }
}
