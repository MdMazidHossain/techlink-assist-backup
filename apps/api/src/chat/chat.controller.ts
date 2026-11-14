import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { ChatGateway } from './chat.gateway';

type AuthedRequest = Request & {
  user: { userId: string; tenantId: string; role: string; email: string };
};

const MAX_MESSAGE_LENGTH = 2000;

@Controller('chat')
@UseGuards(JwtAuthGuard, TenantGuard)
export class ChatController {
  constructor(
    private prisma: PrismaService,
    private gateway: ChatGateway,
  ) {}

  // The ticket must belong to the caller's company, and the caller must be allowed to see it.
  private async assertTicketAccess(req: AuthedRequest, ticketId: string) {
    const { userId, tenantId, role } = req.user;

    const ticket = await this.prisma.ticket.findFirst({
      where: { id: ticketId, tenantId },
      select: { id: true, createdById: true, assignedToId: true, target: true },
    });
    if (!ticket) throw new NotFoundException('Ticket not found');

    if (role === 'EMPLOYEE') {
      if (ticket.createdById !== userId && ticket.assignedToId !== userId) {
        throw new ForbiddenException('You do not have access to this chat');
      }
    } else if (role === 'TECHNICIAN') {
      const mine = ticket.createdById === userId || ticket.assignedToId === userId;
      const openItTicket = ticket.target === 'IT' && ticket.assignedToId === null;
      if (!mine && !openItTicket) {
        throw new ForbiddenException('You do not have access to this chat');
      }
    }
    // COMPANY_ADMIN: all tickets of their own company

    return ticket;
  }

  @Get('messages/:ticketId')
  async getMessages(@Req() req: AuthedRequest, @Param('ticketId') ticketId: string) {
    await this.assertTicketAccess(req, ticketId);
    return this.prisma.chatMessage.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'asc' },
      take: 500,
    });
  }

  // Accepts { message } or { content }. Always saved in the Prisma field "message".
  @Post('messages/:ticketId')
  async sendMessage(
    @Req() req: AuthedRequest,
    @Param('ticketId') ticketId: string,
    @Body() body: { message?: unknown; content?: unknown },
  ) {
    await this.assertTicketAccess(req, ticketId);

    const raw = body?.message ?? body?.content;
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (!text) throw new BadRequestException('Message is required');
    if (text.length > MAX_MESSAGE_LENGTH) {
      throw new BadRequestException(`Message is too long (max ${MAX_MESSAGE_LENGTH} characters)`);
    }

    const sender = await this.prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { firstName: true, lastName: true, email: true },
    });
    const senderName = sender ? `${sender.firstName} ${sender.lastName}`.trim() || sender.email : req.user.email;

    const saved = await this.prisma.chatMessage.create({
      data: {
        ticketId,
        senderId: req.user.userId,
        senderName,
        message: text,
      },
    });

    // Also push to anyone who has this ticket open via the live-chat socket (admin/technician screens)
    this.gateway.server?.to(`ticket_${ticketId}`).emit('new_message', saved);

    return saved;
  }
}