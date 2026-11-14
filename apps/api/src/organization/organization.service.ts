import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrganizationService {
  constructor(private prisma: PrismaService) {}

  // DEPARTMENTS
  async getDepartments(tenantId: string) {
    return this.prisma.department.findMany({
      where: { tenantId },
      include: { _count: { select: { users: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async createDepartment(tenantId: string, data: { name: string; description?: string }) {
    return this.prisma.department.create({ data: { ...data, tenantId } });
  }

  async updateDepartment(tenantId: string, id: string, data: any) {
    return this.prisma.department.update({ where: { id }, data });
  }

  async deleteDepartment(tenantId: string, id: string) {
    return this.prisma.department.delete({ where: { id } });
  }

  // DESIGNATIONS
  async getDesignations(tenantId: string) {
    return this.prisma.designation.findMany({
      where: { tenantId },
      include: { _count: { select: { users: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async createDesignation(tenantId: string, data: { name: string; description?: string }) {
    return this.prisma.designation.create({ data: { ...data, tenantId } });
  }

  async updateDesignation(tenantId: string, id: string, data: any) {
    return this.prisma.designation.update({ where: { id }, data });
  }

  async deleteDesignation(tenantId: string, id: string) {
    return this.prisma.designation.delete({ where: { id } });
  }

  // BRANCHES
  async getBranches(tenantId: string) {
    return this.prisma.branch.findMany({
      where: { tenantId },
      include: { _count: { select: { users: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async createBranch(tenantId: string, data: { name: string; address?: string; city?: string }) {
    return this.prisma.branch.create({ data: { ...data, tenantId } });
  }

  async updateBranch(tenantId: string, id: string, data: any) {
    return this.prisma.branch.update({ where: { id }, data });
  }

  async deleteBranch(tenantId: string, id: string) {
    return this.prisma.branch.delete({ where: { id } });
  }

  // EMPLOYEE DIRECTORY
  async getEmployeeDirectory(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, role: { not: 'SUPER_ADMIN' } },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        status: true,
        departmentId: true,
        department: { select: { id: true, name: true } },
        designationId: true,
        designation: { select: { id: true, name: true } },
        branchId: true,
        branch: { select: { id: true, name: true } },
        managerId: true,
        manager: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { firstName: 'asc' },
    });
  }
}
