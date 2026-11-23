import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export enum AuditAction {
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  USER_CREATED = 'USER_CREATED',
  USER_UPDATED = 'USER_UPDATED',
  USER_DELETED = 'USER_DELETED',
  TICKET_CREATED = 'TICKET_CREATED',
  TICKET_UPDATED = 'TICKET_UPDATED',
  TICKET_DELETED = 'TICKET_DELETED',
  TICKET_ASSIGNED = 'TICKET_ASSIGNED',
  ASSET_CREATED = 'ASSET_CREATED',
  ASSET_ASSIGNED = 'ASSET_ASSIGNED',
  ASSET_DELETED = 'ASSET_DELETED',
  LEAVE_APPROVED = 'LEAVE_APPROVED',
  LEAVE_REJECTED = 'LEAVE_REJECTED',
  SERVICE_REQUEST_CREATED = 'SERVICE_REQUEST_CREATED',
  SERVICE_REQUEST_APPROVED = 'SERVICE_REQUEST_APPROVED',
  INVENTORY_UPDATED = 'INVENTORY_UPDATED',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  TENANT_CREATED = 'TENANT_CREATED',
  TENANT_SUSPENDED = 'TENANT_SUSPENDED',
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private prisma: PrismaService) {}

  async log(data: {
    tenantId?: string | null;
    userId?: string | null;
    userEmail?: string;
    action: string;
    entity?: string;
    entityId?: string;
    changes?: any;
    ipAddress?: string;
    userAgent?: string;
  }) {
    try {
      await this.prisma.auditLog.create({
        data: {
          tenantId: data.tenantId || null,
          userId: data.userId || null,
          action: data.action,
          entity: data.entity || null,
          entityId: data.entityId || null,
          changes: data.changes ? JSON.parse(JSON.stringify(data.changes)) : null,
          ipAddress: data.ipAddress || null,
          userAgent: data.userAgent || null,
        },
      });
      this.logger.log(`📝 Audit: ${data.action} by ${data.userEmail || data.userId}`);
    } catch (err) {
      this.logger.error(`📝 Failed to log audit: ${err.message}`);
    }
  }

  async getLogs(
    tenantId: string,
    filters: { action?: string; userId?: string; limit?: number; search?: string; from?: string; to?: string } = {},
  ) {
    const where: any = { tenantId };
    if (filters.action) where.action = filters.action;
    if (filters.userId) where.userId = filters.userId;

    const s = String(filters.search || '').trim();
    if (s) {
      where.OR = [
        { action: { contains: s, mode: 'insensitive' } },
        { entity: { contains: s, mode: 'insensitive' } },
        {
          user: {
            is: {
              OR: [
                { email: { contains: s, mode: 'insensitive' } },
                { firstName: { contains: s, mode: 'insensitive' } },
                { lastName: { contains: s, mode: 'insensitive' } },
              ],
            },
          },
        },
      ];
    }

    const range: any = {};
    if (filters.from) {
      const f = new Date(filters.from);
      if (!isNaN(f.getTime())) range.gte = f;
    }
    if (filters.to) {
      const t = new Date(filters.to);
      if (!isNaN(t.getTime())) range.lte = t;
    }
    if (range.gte || range.lte) where.createdAt = range;

    const logs = await this.prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: filters.limit || 100,
    });

    return logs;
  }

  async actions(tenantId: string) {
    const rows = await this.prisma.auditLog.findMany({
      where: { tenantId },
      distinct: ['action'],
      select: { action: true },
      orderBy: { action: 'asc' },
    });
    return rows.map((r) => r.action);
  }

  async getStats(tenantId: string) {
    const [total, today, thisWeek] = await Promise.all([
      this.prisma.auditLog.count({ where: { tenantId } }),
      this.prisma.auditLog.count({
        where: { tenantId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      }),
      this.prisma.auditLog.count({
        where: { tenantId, createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      }),
    ]);

    return { total, today, thisWeek };
  }
}
