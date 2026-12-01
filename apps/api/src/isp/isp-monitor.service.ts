/* TL_NOC */
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MikrotikService } from './mikrotik.service';
import { OltPollerService } from './olt-poller.service';

function errMsg(e: any): string {
  return String((e && e.message) || e);
}

// Background monitor: checks routers (+ their interfaces) and OLTs, raises / resolves alerts.
// Interval in seconds: env ISP_MONITOR_INTERVAL_SEC (default 60, 0 = off).
@Injectable()
export class IspMonitorService implements OnModuleInit, OnModuleDestroy {
  private timer: any = null;
  private first: any = null;
  private busy = false;
  private fails = new Map<string, number>();

  constructor(private prisma: PrismaService, private mt: MikrotikService, private poller: OltPollerService) {}

  private get db(): any {
    return this.prisma as any;
  }

  onModuleInit() {
    const sec = parseInt(process.env.ISP_MONITOR_INTERVAL_SEC || '60', 10);
    if (!isFinite(sec) || sec <= 0) return;
    this.first = setTimeout(() => { this.tick(); }, 20000);
    this.timer = setInterval(() => { this.tick(); }, sec * 1000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    if (this.first) clearTimeout(this.first);
  }

  private async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const routers: any[] = await this.db.ispRouter.findMany({ where: { simulation: false } });
      for (let i = 0; i < routers.length; i += 8) {
        await Promise.all(routers.slice(i, i + 8).map((r) => this.checkRouter(r, false).catch((e) => console.error('[isp-monitor] router:', errMsg(e)))));
      }
      // a full SNMP poll is heavier than a router check: every ISP_OLT_POLL_SEC seconds (default 300)
      const every = Math.max(60, parseInt(process.env.ISP_OLT_POLL_SEC || '300', 10) || 300);
      const olts: any[] = await this.db.ispOlt.findMany({
        where: { simulation: false, OR: [{ lastPollAt: null }, { lastPollAt: { lt: new Date(Date.now() - every * 1000) } }, { status: 'OFFLINE' }] },
      });
      for (let i = 0; i < olts.length; i += 8) {
        await Promise.all(olts.slice(i, i + 8).map((o) => this.checkOlt(o, false).catch((e) => console.error('[isp-monitor] olt:', errMsg(e)))));
      }
    } catch (e: any) {
      console.error('[isp-monitor] tick failed:', errMsg(e));
    } finally {
      this.busy = false;
    }
  }

  // ---------- alerts ----------
  private async notifyAdmins(tenantId: string, title: string, message: string) {
    try {
      const admins: any[] = await this.db.user.findMany({ where: { tenantId, role: 'COMPANY_ADMIN', status: 'ACTIVE' }, select: { id: true } });
      if (admins.length === 0) return;
      await this.db.notification.createMany({
        data: admins.map((u) => ({ tenantId, userId: u.id, type: 'DEVICE_OFFLINE', title, message: message.slice(0, 500), link: '/company/isp/monitoring' })),
      });
    } catch (e: any) {
      console.error('[isp-monitor] notify failed:', errMsg(e));
    }
  }

  private async raise(tenantId: string, kind: string, targetType: string, targetId: string, targetName: string, message: string) {
    const ex = await this.db.ispAlert.findFirst({ where: { tenantId, kind, targetId, status: 'OPEN' } });
    if (ex) return;
    await this.db.ispAlert.create({ data: { tenantId, kind, targetType, targetId, targetName, message: message.slice(0, 500) } });
    await this.notifyAdmins(tenantId, 'ALERT: ' + targetName + ' is DOWN', message);
  }

  private async resolve(tenantId: string, kind: string, targetId: string) {
    await this.db.ispAlert.updateMany({ where: { tenantId, kind, targetId, status: 'OPEN' }, data: { status: 'RESOLVED', resolvedAt: new Date() } });
  }

  // ---------- router ----------
  async checkRouter(router: any, immediate: boolean): Promise<any> {
    const live = await this.mt.routerLive(router, true);
    const ok = !!live.ok;
    await this.db.ispRouter.update({
      where: { id: router.id },
      data: {
        status: ok ? 'ONLINE' : 'OFFLINE',
        lastCheckedAt: new Date(),
        lastMessage: ok ? 'Connected. ' + (live.interfaces ? live.interfaces.length : 0) + ' interface(s) checked.' : String(live.message || '').slice(0, 300),
      },
    });
    if (!ok) {
      const n = (this.fails.get(router.id) || 0) + 1;
      this.fails.set(router.id, n);
      if (immediate || n >= 2) {
        await this.raise(router.tenantId, 'ROUTER_DOWN', 'ROUTER', router.id, router.name,
          'Router "' + router.name + '" (' + router.ipAddress + ') is DOWN: ' + String(live.message || ''));
      }
      return { ok: false, status: 'OFFLINE', message: live.message };
    }
    this.fails.delete(router.id);
    await this.resolve(router.tenantId, 'ROUTER_DOWN', router.id);
    if (router.simulation) return { ok: true, status: 'ONLINE', message: live.message };

    // interface transitions: raise only when an interface that was UP is now DOWN
    const prev: Record<string, boolean> = router.ifaceSnapshot && typeof router.ifaceSnapshot === 'object' ? router.ifaceSnapshot : {};
    const snap: Record<string, boolean> = {};
    const openAlerts: any[] = await this.db.ispAlert.findMany({
      where: { tenantId: router.tenantId, kind: 'INTERFACE_DOWN', status: 'OPEN', targetId: { startsWith: router.id + ':' } },
    });
    for (const i of live.interfaces) {
      snap[i.name] = !!i.running;
      const targetId = router.id + ':' + i.name;
      const down = !i.running && !i.disabled;
      if (down && prev[i.name] === true) {
        await this.raise(router.tenantId, 'INTERFACE_DOWN', 'INTERFACE', targetId, router.name + ' / ' + i.name,
          'Interface "' + i.name + '" on router "' + router.name + '" went DOWN' + (i.comment ? ' (' + i.comment + ')' : '') + '.');
      }
    }
    for (const a of openAlerts) {
      const name = String(a.targetId).slice(router.id.length + 1);
      const cur = live.interfaces.find((x: any) => x.name === name);
      if (!cur || cur.running || cur.disabled) await this.resolve(router.tenantId, 'INTERFACE_DOWN', a.targetId);
    }
    if (JSON.stringify(prev) !== JSON.stringify(snap)) {
      await this.db.ispRouter.update({ where: { id: router.id }, data: { ifaceSnapshot: snap } });
    }
    return { ok: true, status: 'ONLINE', message: live.message };
  }

  // ---------- OLT ----------
  async checkOlt(olt: any, immediate: boolean): Promise<any> {
    const r = await this.poller.poll(olt);
    await this.trackOlt(olt, r, immediate);
    return r;
  }

  // raise / resolve the OLT_DOWN alert from a poll result
  async trackOlt(olt: any, r: any, immediate: boolean): Promise<void> {
    if (olt.simulation) return;
    if (r.status === 'OFFLINE') {
      const n = (this.fails.get(olt.id) || 0) + 1;
      this.fails.set(olt.id, n);
      if (immediate || n >= 2) {
        await this.raise(olt.tenantId, 'OLT_DOWN', 'OLT', olt.id, olt.name, 'OLT "' + olt.name + '" (' + olt.ipAddress + ') is DOWN: ' + String(r.message || ''));
      }
    } else if (r.status === 'ONLINE') {
      this.fails.delete(olt.id);
      await this.resolve(olt.tenantId, 'OLT_DOWN', olt.id);
    }
  }
}
