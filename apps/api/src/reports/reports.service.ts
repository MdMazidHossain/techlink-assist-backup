import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async getTicketReport(tenantId: string) {
    const [total, open, inProgress, resolved, closed] = await Promise.all([
      this.prisma.ticket.count({ where: { tenantId } }),
      this.prisma.ticket.count({ where: { tenantId, status: 'OPEN' } }),
      this.prisma.ticket.count({ where: { tenantId, status: 'IN_PROGRESS' } }),
      this.prisma.ticket.count({ where: { tenantId, status: 'RESOLVED' } }),
      this.prisma.ticket.count({ where: { tenantId, status: 'CLOSED' } }),
    ]);

    const priorityCounts = await this.prisma.ticket.groupBy({
      by: ['priority'],
      where: { tenantId },
      _count: true,
    });

    return { total, open, inProgress, resolved, closed, priorityCounts };
  }

  async getAssetReport(tenantId: string) {
    const [total, inUse, inStorage, maintenance] = await Promise.all([
      this.prisma.asset.count({ where: { tenantId } }),
      this.prisma.asset.count({ where: { tenantId, status: 'IN_USE' } }),
      this.prisma.asset.count({ where: { tenantId, status: 'IN_STORAGE' } }),
      this.prisma.asset.count({ where: { tenantId, status: 'UNDER_MAINTENANCE' } }),
    ]);

    const typeCounts = await this.prisma.asset.groupBy({
      by: ['type'],
      where: { tenantId },
      _count: true,
    });

    return { total, inUse, inStorage, maintenance, typeCounts };
  }

  async getTechnicianReport(tenantId: string) {
    const technicians = await this.prisma.user.findMany({
      where: { tenantId, role: 'TECHNICIAN' },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        ticketsAssigned: {
          select: { id: true, status: true },
        },
      },
    });

    return technicians.map((tech) => ({
      id: tech.id,
      name: `${tech.firstName} ${tech.lastName}`,
      email: tech.email,
      assignedTickets: tech.ticketsAssigned.length,
      resolvedTickets: tech.ticketsAssigned.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length,
    }));
  }

  async getDeviceReport(tenantId: string) {
    const [total, online, offline] = await Promise.all([
      this.prisma.device.count({ where: { tenantId } }),
      this.prisma.device.count({ where: { tenantId, status: 'ONLINE' } }),
      this.prisma.device.count({ where: { tenantId, status: 'OFFLINE' } }),
    ]);

    const devices = await this.prisma.device.findMany({
      where: { tenantId },
      select: { hostname: true, cpuUsage: true, ramUsage: true, diskUsage: true, status: true },
    });

    return { total, online, offline, devices };
  }
}
