import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AttendanceRequestsService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, status?: string) {
    const where: any = { tenantId };
    if (status && status !== 'ALL') where.status = status;
    return this.prisma.attendanceCorrectionRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByUser(tenantId: string, userId: string) {
    return this.prisma.attendanceCorrectionRequest.findMany({
      where: { tenantId, userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(tenantId: string, userId: string, userEmail: string, data: any) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    return this.prisma.attendanceCorrectionRequest.create({
      data: {
        tenantId,
        userId,
        userName: (user.firstName || '') + ' ' + (user.lastName || ''),
        userEmail,
        date: data.date,
        requestedClockIn: data.clockIn || null,
        requestedClockOut: data.clockOut || null,
        reason: data.reason,
        status: 'PENDING',
      },
    });
  }

  async approve(tenantId: string, adminId: string, id: string) {
    const req = await this.prisma.attendanceCorrectionRequest.findFirst({
      where: { id, tenantId, status: 'PENDING' },
    });
    if (!req) throw new NotFoundException('Pending request not found');

    const existing = await this.prisma.attendance.findFirst({
      where: { tenantId, userId: req.userId, date: req.date },
    });

    if (existing) {
      await this.prisma.attendance.update({
        where: { id: existing.id },
        data: {
          clockIn: req.requestedClockIn ? new Date(`${req.date}T${req.requestedClockIn}:00`) : new Date(),
          clockOut: req.requestedClockOut ? new Date(`${req.date}T${req.requestedClockOut}:00`) : new Date(),
        },
      });
    } else {
      await this.prisma.attendance.create({
        data: {
          tenantId,
          userId: req.userId,
          date: req.date,
          clockIn: req.requestedClockIn ? new Date(`${req.date}T${req.requestedClockIn}:00`) : new Date(),
          clockOut: req.requestedClockOut ? new Date(`${req.date}T${req.requestedClockOut}:00`) : new Date(),
        },
      });
    }

    return this.prisma.attendanceCorrectionRequest.update({
      where: { id },
      data: { status: 'APPROVED', reviewedById: adminId, reviewedAt: new Date() },
    });
  }

  async reject(tenantId: string, adminId: string, id: string, note?: string) {
    const req = await this.prisma.attendanceCorrectionRequest.findFirst({
      where: { id, tenantId, status: 'PENDING' },
    });
    if (!req) throw new NotFoundException('Pending request not found');

    return this.prisma.attendanceCorrectionRequest.update({
      where: { id },
      data: { status: 'REJECTED', reviewedById: adminId, reviewedAt: new Date(), reviewNote: note || null },
    });
  }

  async cancel(tenantId: string, userId: string, id: string) {
    const req = await this.prisma.attendanceCorrectionRequest.findFirst({
      where: { id, tenantId, userId, status: 'PENDING' },
    });
    if (!req) throw new NotFoundException('Pending request not found');

    return this.prisma.attendanceCorrectionRequest.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}
