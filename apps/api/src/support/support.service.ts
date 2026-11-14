import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SupportService {
  constructor(private prisma: PrismaService) {}

  async createTicket(tenantId: string, user: any, data: any) {
    return this.prisma.platformSupportTicket.create({
      data: {
        tenantId,
        userId: user.userId,
        userName: user.email.split('@')[0],
        userEmail: user.email,
        subject: data.subject,
        description: data.description,
        priority: data.priority || 'MEDIUM',
      },
    });
  }

  async getMyTickets(tenantId: string, userId: string) {
    return this.prisma.platformSupportTicket.findMany({
      where: { tenantId, userId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getAllTickets() {
    return this.prisma.platformSupportTicket.findMany({
      include: {
        tenant: { select: { name: true, subdomain: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getTicket(id: string) {
    const ticket = await this.prisma.platformSupportTicket.findUnique({
      where: { id },
      include: {
        tenant: { select: { name: true, subdomain: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!ticket) throw new NotFoundException('Ticket not found');
    return ticket;
  }

  async addMessage(ticketId: string, senderRole: string, senderName: string, message: string) {
    const ticket = await this.prisma.platformSupportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException('Ticket not found');

    // Add message
    const msg = await this.prisma.platformSupportMessage.create({
      data: {
        ticketId,
        senderRole,
        senderName,
        message,
      },
    });

    // Auto-update status
    if (senderRole === 'SUPER_ADMIN' && ticket.status === 'OPEN') {
      await this.prisma.platformSupportTicket.update({
        where: { id: ticketId },
        data: { status: 'IN_PROGRESS' },
      });
    } else if (senderRole === 'TENANT' && ticket.status === 'RESOLVED') {
      await this.prisma.platformSupportTicket.update({
        where: { id: ticketId },
        data: { status: 'IN_PROGRESS' },
      });
    }

    return msg;
  }

  async updateStatus(id: string, status: string) {
    return this.prisma.platformSupportTicket.update({
      where: { id },
      data: { status: status as any },
    });
  }
}
