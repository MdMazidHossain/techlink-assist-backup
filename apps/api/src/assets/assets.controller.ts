import { Controller, Get, Post, Patch, Body, Param, Req, UseGuards, NotFoundException } from '@nestjs/common';
import { Request } from 'express';
import { AssetsService } from './assets.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { PrismaService } from '../prisma/prisma.service';

@Controller('assets')
@UseGuards(JwtAuthGuard, TenantGuard)
export class AssetsController {
  constructor(
    private readonly assetsService: AssetsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  findAll(@Req() req: Request & { user: any }) {
    return this.prisma.asset.findMany({
      where: { tenantId: req.user.tenantId },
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
