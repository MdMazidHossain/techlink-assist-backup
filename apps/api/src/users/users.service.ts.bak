import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // search: matches first name, last name, email or Employee ID (every word must match)
  // department: a department id, a department name, or "none" for users without a department
  async findAll(tenantId: string, search?: string, department?: string) {
    const where: any = {
      tenantId,
      role: { not: 'SUPER_ADMIN' },
    };
    const and: any[] = [];

    const terms = String(search || '')
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0)
      .slice(0, 5);
    for (const t of terms) {
      and.push({
        OR: [
          { firstName: { contains: t, mode: 'insensitive' } },
          { lastName: { contains: t, mode: 'insensitive' } },
          { email: { contains: t, mode: 'insensitive' } },
          { employeeId: { contains: t, mode: 'insensitive' } },
        ],
      });
    }

    const dep = String(department || '').trim();
    if (dep) {
      if (dep === 'none') {
        and.push({ departmentId: null });
      } else {
        and.push({
          OR: [
            { departmentId: dep },
            { department: { is: { name: { equals: dep, mode: 'insensitive' } } } },
          ],
        });
      }
    }
    if (and.length > 0) where.AND = and;

    return this.prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        permissions: true,
        employeeId: true,
        supervisorId: true,
        departmentId: true,
        designationId: true,
        branchId: true,
        managerId: true,
        department: { select: { id: true, name: true } },
        designation: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
        manager: { select: { id: true, firstName: true, lastName: true } },
        supervisor: { select: { id: true, name: true, email: true } },
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
