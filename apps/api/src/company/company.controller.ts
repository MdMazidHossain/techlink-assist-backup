import {
  Controller, Get, Patch, Post, Body, Req, Res, UseGuards, UseInterceptors, UploadedFile,
  BadRequestException, ForbiddenException, NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { existsSync, mkdirSync, writeFileSync, unlinkSync, readFileSync } from 'fs';
import { join, extname, basename } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

type AuthReq = Request & { user: any };

const UPLOAD_DIR = join(process.cwd(), 'uploads', 'logos');

function detectImageExt(buf: Buffer): string | null {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
  if (buf.length > 12 && buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return '.webp';
  return null;
}

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

@Controller('company')
@UseGuards(JwtAuthGuard, TenantGuard)
export class CompanyController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private assertAdmin(req: AuthReq) {
    if (req.user.role !== 'COMPANY_ADMIN') {
      throw new ForbiddenException('Only Company Admin can do this');
    }
  }

  // Any logged-in user of the company can read this (used by Help & Support card)
  @Get('info')
  async info(@Req() req: AuthReq) {
    const tenantId = req.user.tenantId;
    const t = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, logoUrl: true, contactEmail: true, contactPhone: true, address: true },
    });
    if (!t) throw new NotFoundException('Company not found');

    const admin = await this.prisma.user.findFirst({
      where: { tenantId, role: 'COMPANY_ADMIN', status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
      select: { email: true },
    });

    return {
      name: t.name,
      hasLogo: !!t.logoUrl,
      contactEmail: t.contactEmail,
      contactPhone: t.contactPhone,
      address: t.address,
      defaultEmail: admin ? admin.email : null,
    };
  }

  @Patch('info')
  async update(@Req() req: AuthReq, @Body() body: any) {
    this.assertAdmin(req);
    const tenantId = req.user.tenantId;
    const data: any = {};

    if (body && body.name !== undefined) {
      const n = String(body.name).trim();
      if (!n || n.length > 100) throw new BadRequestException('Company name is required (max 100 characters)');
      data.name = n;
    }
    if (body && body.contactEmail !== undefined) {
      const e = String(body.contactEmail || '').trim();
      if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new BadRequestException('Contact email is not valid');
      data.contactEmail = e || null;
    }
    if (body && body.contactPhone !== undefined) {
      const p = String(body.contactPhone || '').trim();
      if (p && !/^[0-9+\-()\s]{3,30}$/.test(p)) throw new BadRequestException('Contact phone is not valid');
      data.contactPhone = p || null;
    }
    if (body && body.address !== undefined) {
      const a = String(body.address || '').trim();
      if (a.length > 300) throw new BadRequestException('Address is too long (max 300 characters)');
      data.address = a || null;
    }
    if (Object.keys(data).length === 0) throw new BadRequestException('Nothing to update');

    await this.prisma.tenant.update({ where: { id: tenantId }, data });

    await this.audit.log({
      tenantId,
      userId: req.user.userId,
      userEmail: req.user.email,
      action: 'COMPANY_UPDATED',
      entity: 'Tenant',
      entityId: tenantId,
      changes: data,
    });

    return { message: 'Company information updated' };
  }

  @Post('logo')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  async uploadLogo(@Req() req: AuthReq, @UploadedFile() file: any) {
    this.assertAdmin(req);
    if (!file || !file.buffer) throw new BadRequestException('Please choose an image file');
    const ext = detectImageExt(file.buffer);
    if (!ext) throw new BadRequestException('Only JPG, PNG or WEBP images are allowed');

    if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });

    const tenantId = req.user.tenantId;
    const fileName = tenantId + '-' + Date.now() + ext;
    writeFileSync(join(UPLOAD_DIR, fileName), file.buffer);

    const prev = await this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { logoUrl: true } });
    await this.prisma.tenant.update({ where: { id: tenantId }, data: { logoUrl: fileName } });

    if (prev && prev.logoUrl) {
      const oldPath = join(UPLOAD_DIR, basename(prev.logoUrl));
      if (existsSync(oldPath)) {
        try { unlinkSync(oldPath); } catch (e) { /* ignore */ }
      }
    }

    await this.audit.log({
      tenantId,
      userId: req.user.userId,
      userEmail: req.user.email,
      action: 'COMPANY_UPDATED',
      entity: 'Tenant',
      entityId: tenantId,
      changes: { logo: 'updated' },
    });

    return { message: 'Logo updated' };
  }

  @Get('logo')
  async logo(@Req() req: AuthReq, @Res() res: any) {
    const t = await this.prisma.tenant.findUnique({ where: { id: req.user.tenantId }, select: { logoUrl: true } });
    if (!t || !t.logoUrl) throw new NotFoundException('No logo');
    const file = join(UPLOAD_DIR, basename(t.logoUrl));
    if (!existsSync(file)) throw new NotFoundException('No logo');

    res.setHeader('Content-Type', MIME_BY_EXT[extname(file).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, no-cache');
    res.send(readFileSync(file));
  }
}