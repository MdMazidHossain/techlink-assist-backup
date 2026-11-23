import { Controller, Get, Post, Patch, Body, Param, Query, Req, UseGuards, NotFoundException } from '@nestjs/common';
import { Request } from 'express';
import { AssetsService } from './assets.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PrismaService } from '../prisma/prisma.service';

const ASSET_TYPE_VALUES = ['LAPTOP', 'DESKTOP', 'PRINTER', 'SERVER', 'NETWORK_DEVICE', 'ROUTER', 'SWITCH', 'FIREWALL', 'MONITOR', 'PROJECTOR', 'CCTV', 'UPS', 'PHONE', 'TABLET', 'OTHER'];
const ASSET_STATUS_VALUES = ['IN_USE', 'IN_STORAGE', 'UNDER_MAINTENANCE', 'RETIRED'];

function buildAssetWhere(tenantId: string, search?: string, type?: string, status?: string): any {
  const where: any = { tenantId };
  const tokens = String(search || '').trim().split(/\s+/).filter(Boolean).slice(0, 6);
  if (tokens.length > 0) {
    where.AND = tokens.map((t: string) => ({
      OR: [
        { name: { contains: t, mode: 'insensitive' } },
        { serialNumber: { contains: t, mode: 'insensitive' } },
        {
          assignedTo: {
            is: {
              OR: [
                { firstName: { contains: t, mode: 'insensitive' } },
                { lastName: { contains: t, mode: 'insensitive' } },
                { email: { contains: t, mode: 'insensitive' } },
              ],
            },
          },
        },
      ],
    }));
  }
  const ty = String(type || '').trim().toUpperCase();
  if (ASSET_TYPE_VALUES.includes(ty)) where.type = ty;
  const st = String(status || '').trim().toUpperCase();
  if (ASSET_STATUS_VALUES.includes(st)) where.status = st;
  return where;
}

@Controller('assets')
@UseGuards(JwtAuthGuard, TenantGuard)
export class AssetsController {
  constructor(
    private readonly assetsService: AssetsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  findAll(@Req() req: Request & { user: any }, @Query('search') search?: string, @Query('type') type?: string, @Query('status') status?: string) {
    return this.prisma.asset.findMany({
      where: buildAssetWhere(req.user.tenantId, search, type, status),
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Get('my-assets')
  getMyAssets(@Req() req: Request & { user: any }) {
    return this.prisma.asset.findMany({
      where: { tenantId: req.user.tenantId, assignedToId: req.user.userId },
    });
  }

  @Post()
  async create(@Req() req: Request & { user: any }, @Body() data: any) {
    return this.prisma.asset.create({
      data: {
        tenantId: req.user.tenantId,
        name: data.name,
        type: data.type,
        serialNumber: data.serialNumber,
      },
    });
  }

  @Patch(':id/assign')
  async assign(
    @Req() req: Request & { user: any },
    @Param('id') id: string,
    @Body() data: { assignedToId: string; notes?: string },
  ) {
    const asset = await this.prisma.asset.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!asset) throw new NotFoundException('Asset not found');

    // Update asset
    const updated = await this.prisma.asset.update({
      where: { id },
      data: {
        assignedToId: data.assignedToId || null,
        status: data.assignedToId ? 'IN_USE' : 'IN_STORAGE',
      },
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    // Add history
    const employee = data.assignedToId
      ? await this.prisma.user.findUnique({ where: { id: data.assignedToId }, select: { firstName: true, lastName: true } })
      : null;

    await this.prisma.assetHistory.create({
      data: {
        assetId: id,
        assignedToId: data.assignedToId || null,
        action: data.assignedToId ? 'ASSIGNED' : 'UNASSIGNED',
        notes: data.notes || (employee ? `Assigned to ${employee.firstName} ${employee.lastName}` : 'Unassigned'),
        performedBy: req.user.userId,
      },
    });

    return updated;
  }

  @Get(':id/history')
  async getHistory(@Req() req: Request & { user: any }, @Param('id') id: string) {
    const history = await this.prisma.assetHistory.findMany({
      where: { assetId: id },
      orderBy: { createdAt: 'desc' },
    });

    // Get assignedTo names
    const withNames = await Promise.all(
      history.map(async (h) => {
        let assignedName = null;
        if (h.assignedToId) {
          const u = await this.prisma.user.findUnique({ where: { id: h.assignedToId }, select: { firstName: true, lastName: true } });
          if (u) assignedName = `${u.firstName} ${u.lastName}`;
        }
        return { ...h, assignedName };
      }),
    );

    return withNames;
  }

  @Get(':id/notes')
  getNotes(@Req() req: Request & { user: any }, @Param('id') id: string) {
    return this.prisma.assetNote.findMany({
      where: { assetId: id },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post(':id/notes')
  addNote(@Req() req: Request & { user: any }, @Param('id') id: string, @Body() data: { message: string }) {
    return this.prisma.assetNote.create({
      data: { assetId: id, userId: req.user.userId, message: data.message },
    });
  }
}
