import {
  Controller, Get, Post, Body, Param, Req, Res, UseGuards, UseInterceptors, UploadedFile,
  BadRequestException, NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import * as bcrypt from 'bcrypt';
import { existsSync, mkdirSync, writeFileSync, unlinkSync, readFileSync } from 'fs';
import { join, extname, basename } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';

type AuthReq = Request & { user: any };

const UPLOAD_DIR = join(process.cwd(), 'uploads', 'profiles');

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

@Controller('users')
@UseGuards(JwtAuthGuard, TenantGuard)
export class ProfileController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me/profile')
  async myProfile(@Req() req: AuthReq) {
    const user = await this.prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        profileImage: true,
        department: { select: { name: true } },
        designation: { select: { name: true } },
        branch: { select: { name: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');

    const sched = await this.prisma.employeeSchedule.findUnique({
      where: { userId: req.user.userId },
      include: { shift: true },
    });
    const settings = await this.prisma.attendanceSetting.findUnique({ where: { tenantId: req.user.tenantId } });
    const shift: any = sched && sched.shift ? sched.shift : null;

    const start = sched && sched.workStartTime ? sched.workStartTime : shift ? shift.workStartTime : settings ? settings.workStartTime : null;
    const end = sched && sched.workEndTime ? sched.workEndTime : shift ? shift.workEndTime : settings ? settings.workEndTime : null;

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      department: user.department ? user.department.name : null,
      designation: user.designation ? user.designation.name : null,
      branch: user.branch ? user.branch.name : null,
      shiftName: shift ? shift.name : null,
      hasCustomSchedule: !!(sched && (sched.workStartTime || sched.workEndTime || sched.gracePeriodMinutes !== null || sched.weeklyOffDays !== null)),
      workStartTime: start,
      workEndTime: end,
      hasImage: !!user.profileImage,
    };
  }

  @Post('upload-image')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  async uploadImage(@Req() req: AuthReq, @UploadedFile() file: any) {
    if (!file || !file.buffer) throw new BadRequestException('Please choose an image file');
    const ext = detectImageExt(file.buffer);
    if (!ext) throw new BadRequestException('Only JPG, PNG or WEBP images are allowed');

    if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });

    const userId = req.user.userId;
    const fileName = userId + '-' + Date.now() + ext;
    writeFileSync(join(UPLOAD_DIR, fileName), file.buffer);

    const prev = await this.prisma.user.findUnique({ where: { id: userId }, select: { profileImage: true } });
    await this.prisma.user.update({ where: { id: userId }, data: { profileImage: fileName } });

    if (prev && prev.profileImage) {
      const oldPath = join(UPLOAD_DIR, basename(prev.profileImage));
      if (existsSync(oldPath)) {
        try { unlinkSync(oldPath); } catch (e) { /* ignore */ }
      }
    }
    return { message: 'Profile image updated' };
  }

  @Get('profile-image/:userId')
  async profileImage(@Req() req: AuthReq, @Param('userId') userId: string, @Res() res: any) {
    const target = await this.prisma.user.findFirst({
      where: { id: userId, tenantId: req.user.tenantId },
      select: { profileImage: true },
    });
    if (!target || !target.profileImage) throw new NotFoundException('No profile image');

    const file = join(UPLOAD_DIR, basename(target.profileImage));
    if (!existsSync(file)) throw new NotFoundException('No profile image');

    res.setHeader('Content-Type', MIME_BY_EXT[extname(file).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.send(readFileSync(file));
  }

  @Post('change-password')
  async changePassword(@Req() req: AuthReq, @Body() body: any) {
    const currentPassword = body && body.currentPassword ? String(body.currentPassword) : '';
    const newPassword = body && body.newPassword ? String(body.newPassword) : '';
    if (!currentPassword || !newPassword) throw new BadRequestException('Current and new password are required');
    if (newPassword.length < 8) throw new BadRequestException('New password must be at least 8 characters');

    const user = await this.prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { passwordHash: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) throw new BadRequestException('Current password is incorrect');

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({ where: { id: req.user.userId }, data: { passwordHash } });
    return { message: 'Password changed successfully' };
  }
}