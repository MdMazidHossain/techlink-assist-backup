import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  private readonly slaTimes: Record<string, number> = {
    URGENT: 60, HIGH: 240, MEDIUM: 1440, LOW: 4320,
  };

  async getCompanyStats(tenantId: string) {
    // Basic counts
    const [employees, tickets, assets, devices, inventory, leaves] = await Promise.all([
      this.prisma.user.count({ where: { tenantId, role: { not: 'SUPER_ADMIN' } } }),
      this.prisma.ticket.count({ where: { tenantId } }),
      this.prisma.asset.count({ where: { tenantId } }),
      this.prisma.device.count({ where: { tenantId } }),
      this.prisma.inventoryItem.count({ where: { tenantId } }),
      this.prisma.leaveRequest.count({ where: { tenantId, status: 'PENDING' } }),
    ]);

    // Ticket by status
    const [openTickets, inProgressTickets, resolvedTickets, closedTickets] = await Promise.all([
      this.prisma.ticket.count({ where: { tenantId, status: 'OPEN' } }),
      this.prisma.ticket.count({ where: { tenantId, status: 'IN_PROGRESS' } }),
      this.prisma.ticket.count({ where: { tenantId, status: 'RESOLVED' } }),
      this.prisma.ticket.count({ where: { tenantId, status: 'CLOSED' } }),
    ]);

    // Ticket trend (last 7 days)
    const ticketTrend = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);

      const [created, resolved] = await Promise.all([
        this.prisma.ticket.count({
          where: { tenantId, createdAt: { gte: date, lt: nextDay } },
        }),
        this.prisma.ticket.count({
          where: { tenantId, resolvedAt: { gte: date, lt: nextDay } },
        }),
      ]);

      ticketTrend.push({
        date: date.toISOString().split('T')[0],
        day: date.toLocaleDateString('en', { weekday: 'short' }),
        created,
        resolved,
      });
    }

    // Asset distribution by type
    const assetTypes = await this.prisma.asset.groupBy({
      by: ['type'],
      where: { tenantId },
      _count: true,
    });

    // Ticket by priority
    const ticketPriorities = await this.prisma.ticket.groupBy({
      by: ['priority'],
      where: { tenantId },
      _count: true,
    });

    // Ticket by target
    const ticketTargets = await this.prisma.ticket.groupBy({
      by: ['target'],
      where: { tenantId },
      _count: true,
    });

    // SLA breaches (active tickets)
    const activeTickets = await this.prisma.ticket.findMany({
      where: { tenantId, status: { in: ['OPEN', 'IN_PROGRESS'] } },
      select: { id: true, ticketNumber: true, subject: true, priority: true, createdAt: true, target: true },
    });

    const slaBreaches = activeTickets.filter((t) => {
      const slaMin = this.slaTimes[t.priority] || 1440;
      const deadline = new Date(t.createdAt).getTime() + slaMin * 60000;
      return Date.now() > deadline;
    });

    // Recent tickets
    const recentTickets = await this.prisma.ticket.findMany({
      where: { tenantId },
      include: {
        createdBy: { select: { firstName: true, lastName: true } },
        assignedTo: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    // Recent leaves
    const recentLeaves = await this.prisma.leaveRequest.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 3,
    });

    // Low stock items
    const inventoryItems = await this.prisma.inventoryItem.findMany({ where: { tenantId } });
    const lowStockItems = inventoryItems.filter((i) => i.quantity <= i.minStock);

    // Active devices (online)
    const onlineDevices = await this.prisma.device.count({
      where: { tenantId, status: 'ONLINE' },
    });

    return {
      counts: {
        employees, tickets, assets, devices, inventory, leaves,
        onlineDevices,
        openTickets, inProgressTickets, resolvedTickets, closedTickets,
      },
      ticketTrend,
      assetTypes,
      ticketPriorities,
      ticketTargets,
      slaBreaches: slaBreaches.slice(0, 5),
      slaBreachCount: slaBreaches.length,
      recentTickets,
      recentLeaves,
      lowStockCount: lowStockItems.length,
      lowStockItems: lowStockItems.slice(0, 5),
    };
  }

  async getEmployeeStats(tenantId: string, userId: string) {
    // Ticket counts
    const [total, open, inProgress, resolved, closed] = await Promise.all([
      this.prisma.ticket.count({ where: { tenantId, createdById: userId } }),
      this.prisma.ticket.count({ where: { tenantId, createdById: userId, status: 'OPEN' } }),
      this.prisma.ticket.count({ where: { tenantId, createdById: userId, status: 'IN_PROGRESS' } }),
      this.prisma.ticket.count({ where: { tenantId, createdById: userId, status: 'RESOLVED' } }),
      this.prisma.ticket.count({ where: { tenantId, createdById: userId, status: 'CLOSED' } }),
    ]);

    // Ticket trend (last 7 days)
    const ticketTrend = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);

      const count = await this.prisma.ticket.count({
        where: { tenantId, createdById: userId, createdAt: { gte: date, lt: nextDay } },
      });

      ticketTrend.push({
        date: date.toISOString().split('T')[0],
        day: date.toLocaleDateString('en', { weekday: 'short' }),
        count,
      });
    }

    // Ticket by priority
    const priorityCounts = await this.prisma.ticket.groupBy({
      by: ['priority'],
      where: { tenantId, createdById: userId },
      _count: true,
    });

    // Recent tickets
    const recentTickets = await this.prisma.ticket.findMany({
      where: { tenantId, createdById: userId },
      include: {
        assignedTo: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    // My assets
    const assets = await this.prisma.asset.findMany({
      where: { tenantId, assignedToId: userId },
    });

    // My pending leaves
    const pendingLeaves = await this.prisma.leaveRequest.findMany({
      where: { tenantId, userId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    // Recent leaves (all statuses)
    const recentLeaves = await this.prisma.leaveRequest.findMany({
      where: { tenantId, userId },
      orderBy: { createdAt: 'desc' },
      take: 3,
    });

    // Recent service requests
    const recentRequests = await this.prisma.serviceRequest.findMany({
      where: { tenantId, requestedById: userId },
      include: { catalog: true },
      orderBy: { createdAt: 'desc' },
      take: 3,
    });

    return {
      counts: { total, open, inProgress, resolved, closed },
      ticketTrend,
      priorityCounts,
      recentTickets: recentTickets.map((t) => this.addSLA(t)),
      assets,
      pendingLeaves,
      recentLeaves,
      recentRequests,
    };
  }

  private addSLA(t: any) {
    const slaMinutes = this.slaTimes[t.priority] || 1440;
    const createdAt = new Date(t.createdAt);
    const deadline = new Date(createdAt.getTime() + slaMinutes * 60 * 1000);
    const now = new Date();
    const remainingMs = deadline.getTime() - now.getTime();
    const remainingMinutes = Math.floor(remainingMs / 60000);
    const isBreached = remainingMs < 0;

    return {
      ...t,
      sla: {
        deadline: deadline.toISOString(),
        slaMinutes,
        remainingMinutes,
        isBreached,
        percentage: Math.max(0, Math.min(100, ((slaMinutes - remainingMinutes) / slaMinutes) * 100)),
      },
    };
  }
}
