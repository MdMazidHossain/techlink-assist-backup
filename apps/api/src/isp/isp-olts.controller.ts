/* TL_NOC */
import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { RequireModule } from '../modules/modules.interceptor';
import { assertRead, assertWrite, encryptSecret, str } from './isp.util';
import { MikrotikService, cleanHost, LOW_SIGNAL_DBM } from './mikrotik.service';
import { IspMonitorService } from './isp-monitor.service';
import { OltPollerService } from './olt-poller.service';
import { IFMIB_PROFILE, INDEX_MODES, OLT_PROFILES, RX_SCALES } from './olt-profiles';

type AuthReq = Request & { user: any };

export function publicOlt(o: any): any {
  const { snmpCommunity, ...rest } = o;
  return { ...rest, hasSnmp: !!snmpCommunity };
}

@Controller('isp/olts')
@UseGuards(JwtAuthGuard, TenantGuard)
@RequireModule('ISP_MONITORING')
export class IspOltsController {
  constructor(private prisma: PrismaService, private monitor: IspMonitorService, private poller: OltPollerService) {}

  private data(body: any, partial: boolean): any {
    const b = body || {};
    const out: any = {};
    if (!partial || b.name !== undefined) {
      const n = str(b.name);
      if (!n) throw new BadRequestException('OLT name is required');
      out.name = n;
    }
    if (!partial || b.ipAddress !== undefined) out.ipAddress = cleanHost(b.ipAddress);
    if (!partial || b.brand !== undefined) {
      const br = str(b.brand);
      if (!br) throw new BadRequestException('Brand is required');
      out.brand = br.slice(0, 60);
    }
    if (!partial || b.totalPonPorts !== undefined) {
      const p = b.totalPonPorts === undefined || b.totalPonPorts === '' ? 8 : parseInt(String(b.totalPonPorts), 10);
      if (!isFinite(p) || p < 1 || p > 256) throw new BadRequestException('PON ports must be between 1 and 256');
      out.totalPonPorts = p;
    }
    if (b.simulation !== undefined) out.simulation = !!b.simulation;
    if (b.parentRouterId !== undefined) out.parentRouterId = str(b.parentRouterId) || null;
    if (b.snmpPort !== undefined) {
      const p = b.snmpPort === '' || b.snmpPort === null ? 161 : parseInt(String(b.snmpPort), 10);
      if (!isFinite(p) || p < 1 || p > 65535) throw new BadRequestException('SNMP port must be between 1 and 65535');
      out.snmpPort = p;
    }
    if (b.snmpCommunity !== undefined && String(b.snmpCommunity) !== '') out.snmpCommunity = encryptSecret(String(b.snmpCommunity));
    if (b.oltModel !== undefined) out.oltModel = str(b.oltModel).slice(0, 80) || null;
    if (b.oidProfile !== undefined) {
      const k = str(b.oidProfile) || 'auto';
      const keys = ['auto', 'custom', IFMIB_PROFILE.key, ...OLT_PROFILES.map((p) => p.key)];
      if (keys.indexOf(k) === -1) throw new BadRequestException('Unknown OID profile');
      out.oidProfile = k;
    }
    if (b.customOids !== undefined) out.customOids = this.customOids(b.customOids);
    return out;
  }

  private customOids(v: any): any {
    const src = v || {};
    const out: any = {};
    ['status', 'rx', 'tx', 'mac', 'serial', 'name'].forEach((k) => {
      const oid = str(src[k]).replace(/^\./, '');
      if (!oid) return;
      if (!/^1(\.\d{1,10}){3,40}$/.test(oid)) throw new BadRequestException('Custom OID "' + k + '" must be numeric, like 1.3.6.1.4.1.xxxx');
      out[k] = oid;
    });
    if (Object.keys(out).length === 0) return out;
    const index = str(src.index) || 'pon.onu';
    if (INDEX_MODES.indexOf(index as any) === -1) throw new BadRequestException('Unknown OID index format');
    const rxScale = str(src.rxScale) || 'auto';
    if (RX_SCALES.indexOf(rxScale) === -1) throw new BadRequestException('Unknown Rx power scale');
    const online = str(src.onlineValues) || '1';
    if (!/^[\w ,.-]{1,60}$/.test(online)) throw new BadRequestException('Online values must look like 1 or 1,3');
    return { ...out, index, rxScale, onlineValues: online };
  }

  private async assertParent(tenantId: string, id: any) {
    if (!id) return;
    const r = await this.prisma.ispRouter.findFirst({ where: { id, tenantId } });
    if (!r) throw new BadRequestException('Parent router not found');
  }

  @Get()
  async list(@Req() req: AuthReq) {
    assertRead(req);
    const rows = await this.prisma.ispOlt.findMany({ where: { tenantId: req.user.tenantId }, orderBy: { name: 'asc' } });
    return rows.map(publicOlt);
  }

  // vendor / OID profiles for the Add / Edit form
  @Get('profiles')
  profiles(@Req() req: AuthReq) {
    assertRead(req);
    return {
      profiles: [...OLT_PROFILES, IFMIB_PROFILE].map((p) => ({ key: p.key, vendor: p.vendor, label: p.label })),
      indexModes: INDEX_MODES,
      rxScales: RX_SCALES,
    };
  }

  @Post()
  async create(@Req() req: AuthReq, @Body() body: any) {
    assertWrite(req);
    const data = this.data(body, false);
    await this.assertParent(req.user.tenantId, data.parentRouterId);
    try {
      const o = await this.prisma.ispOlt.create({ data: { tenantId: req.user.tenantId, ...data } });
      return publicOlt(o);
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('An OLT with this name already exists');
      throw e;
    }
  }

  @Patch(':id')
  async update(@Req() req: AuthReq, @Param('id') id: string, @Body() body: any) {
    assertWrite(req);
    const found = await this.prisma.ispOlt.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('OLT not found');
    const data = this.data(body, true);
    await this.assertParent(req.user.tenantId, data.parentRouterId);
    try {
      // old ONU rows belong to the old device / demo mode
      const f: any = found;
      const changed = (data.ipAddress !== undefined && data.ipAddress !== f.ipAddress) || (data.simulation !== undefined && data.simulation !== f.simulation);
      if (changed) Object.assign(data, { status: 'UNKNOWN', onuActive: null, onuOffline: null, onuLowSignal: null, lastMessage: 'Settings changed. Press Poll.', lastDiagnostic: {}, lastPollAt: null });
      const o = await this.prisma.ispOlt.update({ where: { id }, data });
      if (changed) await (this.prisma as any).ispOnu.deleteMany({ where: { oltId: id } });
      return publicOlt(o);
    } catch (e: any) {
      if (e && e.code === 'P2002') throw new ConflictException('An OLT with this name already exists');
      throw e;
    }
  }

  @Delete(':id')
  async remove(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const tenantId = req.user.tenantId;
    const found = await this.prisma.ispOlt.findFirst({ where: { id, tenantId } });
    if (!found) throw new NotFoundException('OLT not found');
    await this.prisma.$transaction([
      (this.prisma as any).ispOnu.deleteMany({ where: { oltId: id } }),
      (this.prisma as any).ispAlert.deleteMany({ where: { tenantId, targetId: id } }),
      this.prisma.ispOlt.delete({ where: { id } }),
    ]);
    return { message: 'OLT deleted' };
  }

  @Post(':id/check')
  async check(@Req() req: AuthReq, @Param('id') id: string) {
    assertWrite(req);
    const found = await this.prisma.ispOlt.findFirst({ where: { id, tenantId: req.user.tenantId } });
    if (!found) throw new NotFoundException('OLT not found');
    return this.poller.pollWithin(found, 22000).then(async (r) => {
      if (!r.running) await this.monitor.trackOlt(found, r, true);
      else this.poller.poll(found).then((x) => this.monitor.trackOlt(found, x, true)).catch(() => null);
      return r;
    });
  }

  // OLT Details: PON summary + ONU list with signal (dBm)
  @Get(':id/details')
  async details(@Req() req: AuthReq, @Param('id') id: string) {
    assertRead(req);
    const tenantId = req.user.tenantId;
    const olt = await this.prisma.ispOlt.findFirst({ where: { id, tenantId } });
    if (!olt) throw new NotFoundException('OLT not found');
    const db: any = this.prisma as any;
    const onus: any[] = await db.ispOnu.findMany({ where: { oltId: id }, take: 5000 });
    let parentRouter: any = null;
    if (olt.parentRouterId) {
      parentRouter = await this.prisma.ispRouter.findFirst({
        where: { id: olt.parentRouterId, tenantId },
        select: { id: true, name: true, ipAddress: true, status: true, simulation: true },
      });
    }
    const byPort = new Map<string, any>();
    const ensure = (p: string) => {
      if (!byPort.has(p)) byPort.set(p, { port: p, total: 0, online: 0, offline: 0, unknown: 0, low: 0, rxSum: 0, rxCount: 0 });
      return byPort.get(p);
    };
    // show empty PON ports too, when the device numbers them 1, 2, 3...
    if (onus.every((o) => /^\d+$/.test(o.ponPort))) for (let p = 1; p <= (olt.totalPonPorts || 8); p++) ensure(String(p));
    onus.forEach((o) => {
      const g = ensure(o.ponPort);
      g.total++;
      if (o.status === 'ONLINE') {
        g.online++;
        if (o.rxPowerDbm !== null && o.rxPowerDbm !== undefined) {
          g.rxSum += o.rxPowerDbm;
          g.rxCount++;
          if (o.rxPowerDbm < LOW_SIGNAL_DBM) g.low++;
        }
      } else if (o.status === 'OFFLINE') {
        g.offline++;
      } else {
        g.unknown++;
      }
    });
    const ports = Array.from(byPort.values())
      .map((g) => ({ port: g.port, total: g.total, online: g.online, offline: g.offline, unknown: g.unknown, low: g.low, avgRx: g.rxCount > 0 ? Math.round((g.rxSum / g.rxCount) * 10) / 10 : null }))
      .sort((a, b) => String(a.port).localeCompare(String(b.port), undefined, { numeric: true }));
    onus.sort((a, b) => String(a.onuKey).localeCompare(String(b.onuKey), undefined, { numeric: true }));
    return {
      olt: publicOlt(olt),
      parentRouter,
      lowDbm: LOW_SIGNAL_DBM,
      hasOnuData: onus.length > 0,
      note: onus.length > 0 ? '' : 'No ONU data yet. Press "Poll / Check Now" and read the diagnostic steps.',
      polling: this.poller.isRunning(id),
      ports,
      onus: onus.map((o) => ({ id: o.id, ponPort: o.ponPort, onuKey: o.onuKey, serial: o.serial, mac: o.mac, name: o.name, status: o.status, rxPowerDbm: o.rxPowerDbm, txPowerDbm: o.txPowerDbm })),
    };
  }
}
