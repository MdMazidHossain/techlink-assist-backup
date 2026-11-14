import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

export const DEFAULT_LEAVE_POLICIES = [
  { leaveType: 'SICK', name: 'Sick Leave', totalDays: 14, isPaid: true, isCarryForward: false },
  { leaveType: 'CASUAL', name: 'Casual Leave', totalDays: 10, isPaid: true, isCarryForward: false },
  { leaveType: 'ANNUAL', name: 'Annual Leave', totalDays: 20, isPaid: true, isCarryForward: true },
  { leaveType: 'MATERNITY', name: 'Maternity Leave', totalDays: 112, isPaid: true, isCarryForward: false },
  { leaveType: 'PATERNITY', name: 'Paternity Leave', totalDays: 7, isPaid: true, isCarryForward: false },
  { leaveType: 'UNPAID', name: 'Unpaid Leave', totalDays: 0, isPaid: false, isCarryForward: false },
  { leaveType: 'COMPENSATORY_OFF', name: 'Compensatory Off', totalDays: 0, isPaid: true, isCarryForward: false },
  { leaveType: 'MARRIAGE', name: 'Marriage Leave', totalDays: 7, isPaid: true, isCarryForward: false },
  { leaveType: 'BEREAVEMENT', name: 'Bereavement Leave', totalDays: 3, isPaid: true, isCarryForward: false },
  { leaveType: 'HAJJ_UMRAH', name: 'Hajj/Umrah Leave', totalDays: 30, isPaid: false, isCarryForward: false },
  { leaveType: 'STUDY', name: 'Study Leave', totalDays: 10, isPaid: false, isCarryForward: false },
];

@Injectable()
export class LeavePolicyService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async currentYear(tenantId: string): Promise<number> {
    const s = await this.prisma.attendanceSetting.findUnique({ where: { tenantId } });
    const offset = s ? s.timezoneOffsetMinutes : 360;
    return new Date(Date.now() + offset * 60000).getUTCFullYear();
  }

  async ensureDefaults(tenantId: string) {
    const count = await this.prisma.leavePolicy.count({ where: { tenantId } });
    if (count > 0) return;
    await this.prisma.leavePolicy.createMany({
      data: DEFAULT_LEAVE_POLICIES.map((d) => ({ tenantId, ...d, isDefault: true, isActive: true })),
      skipDuplicates: true,
    });
  }

  async listAll(tenantId: string) {
    await this.ensureDefaults(tenantId);
    return this.prisma.leavePolicy.findMany({
      where: { tenantId },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  // For the leave request form: only names, no day counts
  async listTypes(tenantId: string) {
    await this.ensureDefaults(tenantId);
    return this.prisma.leavePolicy.findMany({
      where: { tenantId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
      select: { leaveType: true, name: true, isPaid: true },
    });
  }

  private cleanDays(v: any): number {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 365) {
      throw new BadRequestException('Total days must be a whole number from 0 to 365');
    }
    return n;
  }

  private makeCode(name: string): string {
    return String(name).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  }

  async create(tenantId: string, user: any, data: any) {
    await this.ensureDefaults(tenantId);
    const name = String(data && data.name ? data.name : '').trim();
    if (!name) throw new BadRequestException('Leave type name is required');
    if (name.length > 60) throw new BadRequestException('Leave type name is too long (max 60 characters)');
    const leaveType = this.makeCode(name);
    if (!leaveType) throw new BadRequestException('Leave type name must contain English letters or numbers');
    const totalDays = this.cleanDays(data.totalDays === undefined ? 0 : data.totalDays);

    let created: any;
    try {
      created = await this.prisma.leavePolicy.create({
        data: {
          tenantId,
          leaveType,
          name,
          totalDays,
          isPaid: data.isPaid === undefined ? true : !!data.isPaid,
          isCarryForward: !!data.isCarryForward,
          isDefault: false,
          isActive: true,
        },
      });
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new BadRequestException('A leave type with this name already exists');
      throw e;
    }

    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'LEAVE_POLICY_CREATED',
      entity: 'LeavePolicy',
      entityId: created.id,
      changes: { leaveType, name, totalDays, isPaid: created.isPaid, isCarryForward: created.isCarryForward },
    });
    return created;
  }

  async update(tenantId: string, user: any, id: string, data: any) {
    const p = await this.prisma.leavePolicy.findFirst({ where: { id, tenantId } });
    if (!p) throw new NotFoundException('Leave type not found');

    const upd: any = {};
    if (data.name !== undefined) {
      const name = String(data.name).trim();
      if (!name) throw new BadRequestException('Leave type name is required');
      if (name.length > 60) throw new BadRequestException('Leave type name is too long (max 60 characters)');
      upd.name = name;
    }
    if (data.totalDays !== undefined) upd.totalDays = this.cleanDays(data.totalDays);
    if (data.isPaid !== undefined) upd.isPaid = !!data.isPaid;
    if (data.isCarryForward !== undefined) upd.isCarryForward = !!data.isCarryForward;
    if (data.isActive !== undefined) upd.isActive = !!data.isActive;

    const saved = await this.prisma.leavePolicy.update({ where: { id }, data: upd });

    // Optionally push the new total into this year's (and future) existing balances
    if (data.applyToBalances && upd.totalDays !== undefined && upd.totalDays !== p.totalDays) {
      const year = await this.currentYear(tenantId);
      const rows = await this.prisma.leaveBalance.findMany({
        where: { leavePolicyId: id, year: { gte: year } },
      });
      if (rows.length > 0) {
        await this.prisma.$transaction(
          rows.map((b) =>
            this.prisma.leaveBalance.update({
              where: { id: b.id },
              data: {
                allocated: saved.totalDays + b.carriedForward,
                remaining: saved.totalDays + b.carriedForward - b.used,
              },
            }),
          ),
        );
      }
    }

    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'LEAVE_POLICY_UPDATED',
      entity: 'LeavePolicy',
      entityId: id,
      changes: { leaveType: p.leaveType, ...upd, applyToBalances: !!data.applyToBalances },
    });
    return saved;
  }

  async remove(tenantId: string, user: any, id: string) {
    const p = await this.prisma.leavePolicy.findFirst({ where: { id, tenantId } });
    if (!p) throw new NotFoundException('Leave type not found');

    const used = await this.prisma.leaveRequest.count({ where: { tenantId, leaveType: p.leaveType } });
    if (used > 0) {
      throw new BadRequestException('This leave type already has leave requests. Deactivate it instead of deleting.');
    }
    await this.prisma.leavePolicy.delete({ where: { id } });
    await this.audit.log({
      tenantId,
      userId: user.userId,
      userEmail: user.email,
      action: 'LEAVE_POLICY_DELETED',
      entity: 'LeavePolicy',
      entityId: id,
      changes: { leaveType: p.leaveType, name: p.name },
    });
    return { message: 'Leave type deleted' };
  }
}