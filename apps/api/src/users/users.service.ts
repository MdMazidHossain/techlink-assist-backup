import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_BASE_PERMISSIONS } from '../auth/permissions.constants';
import * as bcrypt from 'bcrypt';
import * as Papa from 'papaparse';

const IMPORT_COLUMNS = [
  'firstName', 'lastName', 'email', 'employeeId', 'department',
  'designation', 'branch', 'role', 'password', 'supervisorEmail',
];
const IMPORT_MAX_ROWS = 1000;
const IMPORT_ROLES = ['EMPLOYEE', 'TECHNICIAN', 'COMPANY_ADMIN'];
const IMPORT_EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ImportIssue {
  row: number;
  email: string;
  reason: string;
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // ================= BULK IMPORT =================
  importTemplate(): string {
    return '\uFEFF' + IMPORT_COLUMNS.join(',') + '\r\n';
  }

  async importEmployees(tenantId: string, file: Buffer, commonPassword: string) {
    if (file.length >= 2 && file[0] === 0x50 && file[1] === 0x4b) {
      throw new BadRequestException('This is an Excel (.xlsx) file. In Excel use Save As > CSV UTF-8, then upload the CSV file.');
    }
    if (commonPassword && commonPassword.length < 8) {
      throw new BadRequestException('Common password must be at least 8 characters');
    }

    const text = file.toString('utf8').replace(/^\uFEFF/, '');
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h: string) => {
        const key = h.replace(/^\uFEFF/, '').trim().toLowerCase();
        return IMPORT_COLUMNS.find((c) => c.toLowerCase() === key) || h.trim();
      },
    });

    const fields: string[] = parsed.meta.fields || [];
    const missing = ['firstName', 'lastName', 'email'].filter((c) => fields.indexOf(c) === -1);
    if (missing.length > 0) {
      throw new BadRequestException('Missing column(s): ' + missing.join(', ') + '. Please use the downloaded template.');
    }
    const rows = parsed.data;
    if (rows.length === 0) throw new BadRequestException('The file has no employee rows');
    if (rows.length > IMPORT_MAX_ROWS) {
      throw new BadRequestException('Maximum ' + IMPORT_MAX_ROWS + ' employees per file. Please split the file.');
    }

    // login looks users up by email only, so an email must be unique across all companies
    const allUsers = await this.prisma.user.findMany({ select: { email: true, tenantId: true, employeeId: true } });
    const usedEmails = new Set<string>(allUsers.map((u) => u.email.toLowerCase()));
    const usedIds = new Set<string>();
    allUsers.forEach((u) => { if (u.tenantId === tenantId && u.employeeId) usedIds.add(u.employeeId); });

    const toMap = (list: { id: string; name: string }[]) =>
      new Map<string, string>(list.map((x) => [x.name.trim().toLowerCase(), x.id]));
    const select = { id: true, name: true };
    const departments = toMap(await this.prisma.department.findMany({ where: { tenantId }, select }));
    const designations = toMap(await this.prisma.designation.findMany({ where: { tenantId }, select }));
    const branches = toMap(await this.prisma.branch.findMany({ where: { tenantId }, select }));
    const supervisorList = await this.prisma.supervisor.findMany({ where: { tenantId }, select: { id: true, email: true } });
    const supervisors = new Map<string, string>(supervisorList.map((s) => [s.email.trim().toLowerCase(), s.id]));

    // finds a Department / Designation / Branch by name, creates it when it does not exist
    const findOrCreate = async (map: Map<string, string>, model: any, name: string): Promise<string | null> => {
      if (!name) return null;
      const key = name.toLowerCase();
      const found = map.get(key);
      if (found) return found;
      const created = await model.create({ data: { tenantId, name }, select: { id: true } });
      map.set(key, created.id);
      return created.id;
    };

    const hashes = new Map<string, string>();
    const failed: ImportIssue[] = [];
    const warnings: ImportIssue[] = [];
    let success = 0;
    let duplicates = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const get = (k: string) => String(r[k] === undefined || r[k] === null ? '' : r[k]).trim();
      const row = i + 2; // row 1 of the file is the header
      const email = get('email');
      const fail = (reason: string) => { failed.push({ row, email, reason }); };

      const firstName = get('firstName');
      const lastName = get('lastName');
      if (!firstName || !lastName) { fail('First name and last name are required'); continue; }
      if (!IMPORT_EMAIL_RX.test(email)) { fail('Invalid email address'); continue; }
      if (usedEmails.has(email.toLowerCase())) { duplicates++; fail('Duplicate email (skipped)'); continue; }

      const employeeId = get('employeeId') || null;
      if (employeeId && employeeId.length > 40) { fail('Employee ID is too long (max 40 characters)'); continue; }
      if (employeeId && usedIds.has(employeeId)) { fail('Duplicate Employee ID (skipped)'); continue; }

      const role = (get('role') || 'EMPLOYEE').toUpperCase().replace(/[\s-]+/g, '_');
      if (IMPORT_ROLES.indexOf(role) === -1) { fail('Invalid role. Use EMPLOYEE, TECHNICIAN or COMPANY_ADMIN'); continue; }

      // a password typed in the file wins, otherwise the common password is used
      const password = String(r['password'] || '').trim() || commonPassword;
      if (password.length < 8) { fail('Password must be at least 8 characters (fill the password column or the common password box)'); continue; }

      const supervisorEmail = get('supervisorEmail').toLowerCase();
      const supervisorId = supervisorEmail ? supervisors.get(supervisorEmail) || null : null;

      try {
        let passwordHash = hashes.get(password);
        if (!passwordHash) {
          passwordHash = await bcrypt.hash(password, 10);
          hashes.set(password, passwordHash);
        }
        const departmentId = await findOrCreate(departments, this.prisma.department, get('department'));
        const designationId = await findOrCreate(designations, this.prisma.designation, get('designation'));
        const branchId = await findOrCreate(branches, this.prisma.branch, get('branch'));

        await this.prisma.user.create({
          data: {
            tenantId,
            email,
            passwordHash,
            firstName,
            lastName,
            role: role as any,
            status: 'ACTIVE',
            permissions: role === 'COMPANY_ADMIN' ? [] : [...DEFAULT_BASE_PERMISSIONS],
            departmentId,
            designationId,
            branchId,
            employeeId,
            supervisorId,
          },
          select: { id: true },
        });
        success++;
        usedEmails.add(email.toLowerCase());
        if (employeeId) usedIds.add(employeeId);
        if (supervisorEmail && !supervisorId) {
          warnings.push({ row, email, reason: 'Created without supervisor: ' + supervisorEmail + ' is not in the supervisor list' });
        }
      } catch (e: any) {
        console.error('Import failed for row ' + row + ':', e && e.message ? e.message : e);
        fail(e && e.code === 'P2002' ? 'Duplicate email or Employee ID (skipped)' : 'Could not create this employee');
      }
    }

    return { total: rows.length, success, failedCount: failed.length, duplicates, failed, warnings };
  }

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
        exemptFromAttendance: true,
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
