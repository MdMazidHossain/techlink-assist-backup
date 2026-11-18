import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface Approver {
  id: string;
  email: string;
  role: string;
  isOwner: boolean;
}

function hasApprove(perms: any): boolean {
  if (perms === 'ALL') return true;
  return Array.isArray(perms) && (perms.includes('approve_leave') || perms.includes('APPROVE_LEAVE'));
}

@Injectable()
export class LeaveAccessService {
  constructor(private prisma: PrismaService) {}

  // Company Owner = the oldest Company Admin of the company
  async ownerId(tenantId: string): Promise<string | null> {
    const o = await this.prisma.user.findFirst({
      where: { tenantId, role: 'COMPANY_ADMIN' },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    return o ? o.id : null;
  }

  // Owner (and Super Admin) can always decide leave. Everyone else needs the approve_leave permission.
  async canApprove(user: any): Promise<boolean> {
    if (user.role === 'SUPER_ADMIN') return true;
    const owner = await this.ownerId(user.tenantId);
    if (owner && owner === user.userId) return true;
    const u = await this.prisma.user.findUnique({ where: { id: user.userId }, select: { permissions: true } });
    return !!u && hasApprove(u.permissions);
  }

  // Owner + every user with approve_leave (any role)
  async approvers(tenantId: string): Promise<Approver[]> {
    const owner = await this.ownerId(tenantId);
    const users = await this.prisma.user.findMany({
      where: { tenantId, status: 'ACTIVE', role: { not: 'SUPER_ADMIN' } },
      select: { id: true, email: true, role: true, permissions: true },
    });
    return users
      .filter((u) => u.id === owner || hasApprove(u.permissions))
      .map((u) => ({ id: u.id, email: u.email, role: String(u.role), isOwner: u.id === owner }));
  }
}