import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SupportService {
  constructor(private prisma: PrismaService) {}

  // Sends a notification to every active Super Admin
  private async notifySuperAdmins(type: string, title: string, message: string) {
    try {
      const admins = await this.prisma.user.findMany({
        where: { role: 'SUPER_ADMIN', status: 'ACTIVE' },
        select: { id: true, tenantId: true },
      });
      if (admins.length === 0) return;
      await this.prisma.notification.createMany({
        data: admins.map((a) => ({
          tenantId: a.tenantId,
          userId: a.id,
          type: type as any,
          title,
          message,
          link: '/superadmin/support',
        })),
      });
    } catch (e) {
      console.error('notifySuperAdmins failed:', e);
    }
  }

  async createTicket(tenantId: string, user: any, data: any) {
    const ticket = await this.prisma.platformSupportTicket.create({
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

    try {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true },
      });
      await this.notifySuperAdmins(
        'TICKET_CREATED',
        'New support ticket',
        `${tenant?.name || 'A company'}: ${ticket.subject} (${ticket.priority})`,
      );
    } catch (e) {
      console.error('Support ticket notification failed:', e);
    }

    return ticket;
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

    // Notifications
    try {
      if (senderRole === 'TENANT') {
        await this.notifySuperAdmins(
          'TICKET_COMMENT',
          'New message on support ticket',
          `${senderName}: ${ticket.subject}`,
        );
      } else if (senderRole === 'SUPER_ADMIN') {
        await this.prisma.notification.create({
          data: {
            tenantId: ticket.tenantId,
            userId: ticket.userId,
            type: 'TICKET_COMMENT' as any,
            title: 'Support team replied',
            message: ticket.subject,
            link: '/support',
          },
        });
      }
    } catch (e) {
      console.error('Support message notification failed:', e);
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