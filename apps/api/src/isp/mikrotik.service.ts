import { BadRequestException, Injectable } from '@nestjs/common';
import * as net from 'net';
import { PrismaService } from '../prisma/prisma.service';
import { decryptSecret } from './isp.util';

export function cleanHost(v: any): string {
  const h = String(v === undefined || v === null ? '' : v).trim().toLowerCase();
  if (!h) throw new BadRequestException('IP address / host is required');
  if (!/^[a-z0-9.\-:]+$/.test(h)) throw new BadRequestException('IP address / host is not valid');
  if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.indexOf('127.') === 0 || h.indexOf('169.254.') === 0) {
    throw new BadRequestException('This address is not allowed');
  }
  return h;
}

function encLen(n: number): Buffer {
  if (n < 0x80) return Buffer.from([n]);
  if (n < 0x4000) return Buffer.from([(n >> 8) | 0x80, n & 0xff]);
  if (n < 0x200000) return Buffer.from([(n >> 16) | 0xc0, (n >> 8) & 0xff, n & 0xff]);
  if (n < 0x10000000) return Buffer.from([(n >> 24) | 0xe0, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]);
  return Buffer.from([0xf0, (n >> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]);
}

// Minimal RouterOS API client (RouterOS 6.43+ plain login)
export class RouterOsClient {
  private sock!: net.Socket;
  private buf: Buffer = Buffer.alloc(0);
  private cur: string[] = [];
  private sentences: string[][] = [];
  private waiters: Array<() => void> = [];
  private err: Error | null = null;

  connect(host: string, port: number, ms: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const s = new net.Socket();
      this.sock = s;
      s.setTimeout(ms);
      s.once('connect', () => resolve());
      s.on('data', (d: Buffer) => { this.buf = Buffer.concat([this.buf, d]); this.parse(); });
      s.on('timeout', () => { const e = new Error('Connection timed out'); this.fail(e); reject(e); s.destroy(); });
      s.on('error', (e: Error) => { this.fail(e); reject(e); });
      s.on('close', () => this.fail(new Error('Connection closed')));
      s.connect(port, host);
    });
  }

  private fail(e: Error) {
    if (!this.err) this.err = e;
    this.wake();
  }

  private wake() {
    const w = this.waiters;
    this.waiters = [];
    w.forEach((f) => f());
  }

  private readWord(): string | null {
    const b = this.buf;
    if (b.length < 1) return null;
    const c = b[0];
    let len = 0;
    let off = 1;
    if (c < 0x80) { len = c; }
    else if (c < 0xc0) { if (b.length < 2) return null; len = ((c & 0x3f) << 8) | b[1]; off = 2; }
    else if (c < 0xe0) { if (b.length < 3) return null; len = ((c & 0x1f) << 16) | (b[1] << 8) | b[2]; off = 3; }
    else if (c < 0xf0) { if (b.length < 4) return null; len = ((c & 0x0f) << 24) | (b[1] << 16) | (b[2] << 8) | b[3]; off = 4; }
    else { if (b.length < 5) return null; len = b.readUInt32BE(1); off = 5; }
    if (b.length < off + len) return null;
    const w = b.toString('utf8', off, off + len);
    this.buf = b.subarray(off + len);
    return w;
  }

  private parse() {
    for (;;) {
      const w = this.readWord();
      if (w === null) break;
      if (w === '') { this.sentences.push(this.cur); this.cur = []; } else { this.cur.push(w); }
    }
    this.wake();
  }

  private nextSentence(): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const attempt = () => {
        if (this.sentences.length > 0) return resolve(this.sentences.shift() as string[]);
        if (this.err) return reject(this.err);
        this.waiters.push(attempt);
      };
      attempt();
    });
  }

  async talk(words: string[]): Promise<Array<Record<string, string>>> {
    const parts: Buffer[] = [];
    for (const w of words) {
      const wb = Buffer.from(w, 'utf8');
      parts.push(encLen(wb.length), wb);
    }
    parts.push(Buffer.from([0]));
    this.sock.write(Buffer.concat(parts));
    const rows: Array<Record<string, string>> = [];
    let trapMsg: string | null = null;
    for (;;) {
      const s = await this.nextSentence();
      const attrs: Record<string, string> = {};
      for (const w of s.slice(1)) {
        if (w.charAt(0) === '=') {
          const i = w.indexOf('=', 1);
          if (i > 0) attrs[w.slice(1, i)] = w.slice(i + 1);
        }
      }
      if (s[0] === '!re') rows.push(attrs);
      else if (s[0] === '!fatal') throw new Error(attrs['message'] || 'RouterOS error');
      else if (s[0] === '!trap') trapMsg = attrs['message'] || 'RouterOS error';
      else if (s[0] === '!done') { if (trapMsg !== null) throw new Error(trapMsg); return rows; }
    }
  }

  async login(user: string, pass: string) {
    await this.talk(['/login', '=name=' + user, '=password=' + pass]);
  }

  close() {
    try { this.sock.destroy(); } catch (e) { /* ignore */ }
  }
}

function tcpProbe(host: string, port: number, ms: number): Promise<string> {
  return new Promise((resolve) => {
    const s = new net.Socket();
    let done = false;
    const end = (r: string) => { if (done) return; done = true; s.destroy(); resolve(r); };
    s.setTimeout(ms);
    s.once('connect', () => end('open'));
    s.once('timeout', () => end('timeout'));
    s.once('error', (e: any) => end(e && e.code === 'ECONNREFUSED' ? 'refused' : 'error'));
    s.connect(port, host);
  });
}

export function explainRouterError(e: any, host?: string, port?: number): string {
  const msg = String((e && e.message) || e);
  const code = e && e.code ? String(e.code) : '';
  const at = host ? host + ':' + (port || 8728) : 'the router';
  if (code === 'ETIMEDOUT' || /timed out/i.test(msg)) return 'Connection timed out: ' + at + ' did not answer. Check the IP address, the network path and the firewall.';
  if (code === 'ECONNREFUSED') return 'Port closed: ' + at + ' refused the connection. Enable the API service on the router (IP > Services > api) and check the port.';
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return 'Host not found: please check the IP address / host name.';
  if (code === 'EHOSTUNREACH' || code === 'ENETUNREACH') return 'The router is unreachable from the server (no route to ' + at + ').';
  if (/invalid user|cannot log in|bad (user|login)|wrong password/i.test(msg)) return 'Login failed: wrong username or password.';
  if (/not enough permissions/i.test(msg)) return 'The router user has no write permission. Use a user from the "write" or "full" group.';
  if (/input does not match any value of profile/i.test(msg)) return 'The MikroTik profile of this package does not exist on the router. Create it on the router or change the package profile.';
  if (code === 'ECONNRESET' || /connection closed/i.test(msg)) return 'The router closed the connection. Check that the API service allows this server IP address.';
  return msg;
}

// An ONU with a receive power below this value (dBm) is shown as "low signal"
export const LOW_SIGNAL_DBM = -27;

function rnd(a: number, b: number): number {
  return a + Math.floor(Math.random() * (b - a + 1));
}

@Injectable()
export class MikrotikService {
  constructor(private prisma: PrismaService) {}

  private async withRouter<T>(router: any, fn: (c: RouterOsClient) => Promise<T>): Promise<T> {
    const c = new RouterOsClient();
    try {
      await c.connect(router.ipAddress, router.apiPort || 8728, 5000);
      await c.login(router.username, decryptSecret(router.password || ''));
      return await fn(c);
    } finally {
      c.close();
    }
  }

  async testRouter(router: any): Promise<{ ok: boolean; status: string; message: string; simulated?: boolean }> {
    if (router.simulation) return { ok: true, status: 'ONLINE', simulated: true, message: 'Simulation mode: router is assumed ONLINE' };
    const t0 = Date.now();
    try {
      const rows = await this.withRouter(router, (c) => c.talk(['/system/identity/print']));
      const id = rows.length > 0 && rows[0]['name'] ? rows[0]['name'] : '?';
      return { ok: true, status: 'ONLINE', message: 'Connected in ' + (Date.now() - t0) + ' ms. Router identity: ' + id };
    } catch (e: any) {
      return { ok: false, status: 'OFFLINE', message: String((e && e.message) || e) };
    }
  }

  async checkRouterAndSave(router: any) {
    const r = await this.testRouter(router);
    await this.prisma.ispRouter.update({
      where: { id: router.id },
      data: { status: r.status, lastCheckedAt: new Date(), lastMessage: String(r.message).slice(0, 300) },
    });
    return r;
  }

  async checkOltLegacy(olt: any): Promise<any> {
    if (olt.simulation) {
      const ports = olt.totalPonPorts || 8;
      const active = rnd(ports * 4, ports * 16);
      return {
        status: 'ONLINE', message: 'Simulation mode: demo numbers',
        onuActive: active, onuOffline: rnd(0, Math.max(1, Math.floor(active / 10))), onuLowSignal: rnd(0, 3),
      };
    }
    const results = await Promise.all([80, 443, 22, 23].map((p) => tcpProbe(olt.ipAddress, p, 3000)));
    const up = results.some((r) => r === 'open' || r === 'refused');
    return {
      status: up ? 'ONLINE' : 'OFFLINE',
      message: up ? 'Reachable on the network.' : 'No response from the device',
      onuActive: null, onuOffline: null, onuLowSignal: null,
    };
  }

  async checkOltAndSave(olt: any) {
    const r = await this.checkOlt(olt);
    await this.prisma.ispOlt.update({
      where: { id: olt.id },
      data: {
        status: r.status, lastPingAt: new Date(), lastMessage: String(r.message).slice(0, 300),
        onuActive: r.onuActive, onuOffline: r.onuOffline, onuLowSignal: r.onuLowSignal,
      },
    });
    return r;
  }

  // Enable (ACTIVE) or disable (anything else) the subscriber's PPPoE secret. Never throws.
  async syncSubscriber(sub: any): Promise<any> {
    try {
      if (!sub || !sub.routerId || !sub.pppoeUsername) return { skipped: true, message: 'No router or PPPoE username set, router not changed' };
      const router = await this.prisma.ispRouter.findFirst({ where: { id: sub.routerId, tenantId: sub.tenantId } });
      if (!router) return { skipped: true, message: 'Router not found, router not changed' };
      const enable = sub.status === 'ACTIVE';
      if (router.simulation) return { ok: true, simulated: true, message: '[Simulation] PPPoE ' + (enable ? 'enabled' : 'disabled') + ' for ' + sub.pppoeUsername };
      await this.withRouter(router, async (c) => {
        const rows = await c.talk(['/ppp/secret/print', '?name=' + sub.pppoeUsername]);
        if (rows.length === 0) throw new Error('PPPoE user "' + sub.pppoeUsername + '" was not found on the router');
        await c.talk([enable ? '/ppp/secret/enable' : '/ppp/secret/disable', '=.id=' + rows[0]['.id']]);
        if (!enable) {
          const act = await c.talk(['/ppp/active/print', '?name=' + sub.pppoeUsername]);
          for (const a of act) await c.talk(['/ppp/active/remove', '=.id=' + a['.id']]);
        }
      });
      return { ok: true, message: 'PPPoE ' + (enable ? 'enabled' : 'disabled') + ' on ' + router.name };
    } catch (e: any) {
      return { ok: false, message: 'Router could not be updated: ' + String((e && e.message) || e) };
    }
  }

  // ---------- detailed Test Connection (works for a saved or an unsaved router) ----------
  async testConnection(router: any): Promise<any> {
    const info: any = { ok: false, status: 'OFFLINE', stage: 'connect', canRead: false, canWrite: null, accessLevel: 'unknown', identity: '', version: '', message: '' };
    if (router.simulation) {
      return { ...info, ok: true, status: 'ONLINE', simulated: true, stage: 'done', canRead: true, canWrite: true, accessLevel: 'full', identity: 'Simulation', message: 'Simulation mode: the router is assumed ONLINE with full access' };
    }
    const host = String(router.ipAddress || '');
    const port = router.apiPort || 8728;
    const t0 = Date.now();
    const c = new RouterOsClient();
    try {
      try { await c.connect(host, port, 5000); } catch (e: any) { return { ...info, stage: 'connect', message: explainRouterError(e, host, port) }; }
      try { await c.login(router.username, decryptSecret(router.password || '')); } catch (e: any) { return { ...info, stage: 'login', message: explainRouterError(e, host, port) }; }
      info.ok = true; info.status = 'ONLINE'; info.canRead = true;
      try { const r = await c.talk(['/system/identity/print']); if (r.length > 0) info.identity = r[0]['name'] || ''; } catch (e) { /* optional */ }
      try { const r = await c.talk(['/system/resource/print']); if (r.length > 0) info.version = r[0]['version'] || ''; } catch (e) { /* optional */ }
      try {
        const me = await c.talk(['/user/print', '?name=' + router.username]);
        const group = me.length > 0 ? String(me[0]['group'] || '') : '';
        info.group = group;
        if (group === 'full') { info.canWrite = true; info.accessLevel = 'full'; }
        else if (group) {
          const g = await c.talk(['/user/group/print', '?name=' + group]);
          const pol = g.length > 0 ? String(g[0]['policy'] || '').split(',') : [];
          if (pol.length > 0) {
            info.canWrite = pol.indexOf('write') !== -1;
            info.canRead = pol.indexOf('read') !== -1 || info.canWrite;
            info.accessLevel = info.canWrite ? 'write' : 'read';
          }
        }
      } catch (e) { /* access level could not be checked */ }
      const who = (info.identity || 'router') + (info.version ? ' (RouterOS ' + info.version + ')' : '');
      const acc = info.accessLevel === 'full' ? 'Access: FULL (can read and write).'
        : info.accessLevel === 'write' ? 'Access: WRITE (can read and create/update PPPoE users).'
        : info.accessLevel === 'read' ? 'Access: READ-ONLY (can read users and profiles, cannot create PPPoE users).'
        : 'Access level could not be checked.';
      info.message = 'Connected in ' + (Date.now() - t0) + ' ms to ' + who + '. ' + acc;
      info.stage = 'done';
      return info;
    } finally {
      c.close();
    }
  }

  async checkRouterDetailedAndSave(router: any) {
    const r = await this.testConnection(router);
    await this.prisma.ispRouter.update({
      where: { id: router.id },
      data: { status: r.status, lastCheckedAt: new Date(), lastMessage: String(r.message).slice(0, 300) },
    });
    return r;
  }

  // Creates (or updates) the PPPoE secret of one subscriber on its router. Never throws.
  async pushSubscriber(sub: any): Promise<any> {
    let router: any = null;
    try {
      if (!sub || !sub.routerId) return { ok: false, skipped: true, message: 'No router selected for this customer' };
      if (!sub.pppoeUsername) return { ok: false, skipped: true, message: 'No PPPoE username, nothing to create on the router' };
      router = await this.prisma.ispRouter.findFirst({ where: { id: sub.routerId, tenantId: sub.tenantId } });
      if (!router) return { ok: false, message: 'Router not found' };
      const pw = decryptSecret(sub.pppoePassword || '');
      if (!pw) return { ok: false, message: 'No PPPoE password saved for this customer. Edit the customer, set a password, then retry.' };
      const pkg = await this.prisma.ispPackage.findFirst({ where: { id: sub.packageId, tenantId: sub.tenantId } });
      const profile = pkg && pkg.mikrotikProfile ? pkg.mikrotikProfile : '';
      const disabled = sub.status === 'ACTIVE' ? 'no' : 'yes';
      if (router.simulation) return { ok: true, simulated: true, message: '[Simulation] PPPoE user ' + sub.pppoeUsername + ' pushed to ' + router.name };
      let created = false;
      await this.withRouter(router, async (c) => {
        const rows = await c.talk(['/ppp/secret/print', '?name=' + sub.pppoeUsername]);
        if (rows.length > 0) {
          const words = ['/ppp/secret/set', '=.id=' + rows[0]['.id'], '=password=' + pw, '=disabled=' + disabled];
          if (profile) words.push('=profile=' + profile);
          await c.talk(words);
        } else {
          const words = ['/ppp/secret/add', '=name=' + sub.pppoeUsername, '=password=' + pw, '=service=pppoe', '=disabled=' + disabled];
          if (profile) words.push('=profile=' + profile);
          await c.talk(words);
          created = true;
        }
      });
      const note = profile ? '' : ' (package has no MikroTik profile, router default profile used)';
      return { ok: true, created, message: (created ? 'PPPoE user created on ' : 'PPPoE user updated on ') + router.name + note };
    } catch (e: any) {
      return { ok: false, message: explainRouterError(e, router ? router.ipAddress : undefined, router ? router.apiPort : undefined) };
    }
  }

  // Push + remember the result on the subscriber (status / error / time)
  async pushAndRecord(sub: any): Promise<any> {
    const r = await this.pushSubscriber(sub);
    const data: any = r.ok
      ? { mikrotikSyncStatus: 'PUSHED', mikrotikSyncError: null, mikrotikSyncedAt: new Date() }
      : { mikrotikSyncStatus: r.skipped ? 'NOT_PUSHED' : 'FAILED', mikrotikSyncError: String(r.message || '').slice(0, 300) };
    try {
      await (this.prisma as any).ispSubscriber.update({ where: { id: sub.id }, data });
    } catch (e) {
      console.error('[isp] could not save push status');
    }
    return r;
  }

  // ---------- TL_NOC: OLT (parent router, private IP), ONU data, router live data ----------
  // Total PPPoE users (/ppp/secret) and online PPPoE users (/ppp/active) of one router. Never throws.
  async pppoeCounts(router: any): Promise<any> {
    if (router.simulation) return { ok: true, simulated: true, total: 0, active: 0, message: 'Simulation mode: demo router' };
    try {
      const r = await this.withRouter(router, async (c) => {
        const sec = await c.talk(['/ppp/secret/print', '=.proplist=.id']);
        const act = await c.talk(['/ppp/active/print', '=.proplist=.id']);
        return { total: sec.length, active: act.length };
      });
      return { ok: true, total: r.total, active: r.active, message: 'Connected' };
    } catch (e: any) {
      return { ok: false, total: 0, active: 0, message: explainRouterError(e, router.ipAddress, router.apiPort) };
    }
  }

  private isPrivateHost(h: string): boolean {
    return /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(String(h || ''));
  }

  async onuStats(oltId: string): Promise<{ onuActive: number; onuOffline: number; onuLowSignal: number } | null> {
    const rows: any[] = await (this.prisma as any).ispOnu.findMany({ where: { oltId }, select: { status: true, rxPowerDbm: true } });
    if (rows.length === 0) return null;
    let active = 0;
    let offline = 0;
    let low = 0;
    rows.forEach((r) => {
      if (r.status === 'ONLINE') {
        active++;
        if (r.rxPowerDbm !== null && r.rxPowerDbm !== undefined && r.rxPowerDbm < LOW_SIGNAL_DBM) low++;
      } else {
        offline++;
      }
    });
    return { onuActive: active, onuOffline: offline, onuLowSignal: low };
  }

  // demo ONU rows for simulation-mode OLTs
  private async simulateOnus(olt: any) {
    const db: any = this.prisma as any;
    const ports = olt.totalPonPorts || 8;
    const data: any[] = [];
    for (let p = 1; p <= ports; p++) {
      const n = rnd(4, 12);
      for (let i = 1; i <= n; i++) {
        const off = Math.random() < 0.06;
        const rx = -(17 + Math.random() * Math.random() * 12);
        data.push({
          tenantId: olt.tenantId,
          oltId: olt.id,
          ponPort: String(p),
          onuKey: p + ':' + i,
          serial: 'SIM' + (p * 100 + i).toString(16).toUpperCase().padStart(5, '0'),
          name: 'ONU ' + p + '/' + i,
          status: off ? 'OFFLINE' : 'ONLINE',
          rxPowerDbm: off ? null : Math.round(rx * 10) / 10,
        });
      }
    }
    await db.ispOnu.deleteMany({ where: { oltId: olt.id } });
    if (data.length > 0) await db.ispOnu.createMany({ data });
  }

  private async checkOltViaRouter(olt: any): Promise<any> {
    const none = { onuActive: null, onuOffline: null, onuLowSignal: null };
    const router = await this.prisma.ispRouter.findFirst({ where: { id: olt.parentRouterId, tenantId: olt.tenantId } });
    if (!router) return { status: 'OFFLINE', message: 'The parent MikroTik router was not found (deleted?). Select another parent router for this OLT.', ...none };
    if (router.simulation) return { status: 'ONLINE', message: 'Parent router "' + router.name + '" is in simulation mode: the OLT is assumed reachable.', ...none };
    try {
      let recv = 0;
      let timeRows = 0;
      let avg = '';
      await this.withRouter(router, async (c) => {
        const rows = await c.talk(['/ping', '=address=' + olt.ipAddress, '=count=3']);
        rows.forEach((r) => {
          const n = parseInt(r['received'] || '0', 10);
          if (n > recv) recv = n;
          if (r['time']) timeRows++;
          if (r['avg-rtt']) avg = r['avg-rtt'];
        });
      });
      if (timeRows > recv) recv = timeRows;
      if (recv > 0) {
        return { status: 'ONLINE', message: 'Reachable through parent router "' + router.name + '" (' + recv + '/3 ping replies' + (avg ? ', avg ' + avg : '') + ').', ...none };
      }
      return { status: 'OFFLINE', message: 'Parent router "' + router.name + '" is online, but the OLT ' + olt.ipAddress + ' did not answer ping. Check the OLT power, the link / VLAN between the router and the OLT, and the OLT IP address.', ...none };
    } catch (e: any) {
      return { status: 'OFFLINE', message: 'Parent router "' + router.name + '" could not be reached, so the OLT cannot be checked: ' + explainRouterError(e, router.ipAddress, router.apiPort), ...none };
    }
  }

  async checkOlt(olt: any): Promise<any> {
    if (olt.simulation) {
      await this.simulateOnus(olt);
      const st = await this.onuStats(olt.id);
      return {
        status: 'ONLINE', message: 'Simulation mode: demo ONU data',
        onuActive: st ? st.onuActive : null, onuOffline: st ? st.onuOffline : null, onuLowSignal: st ? st.onuLowSignal : null,
      };
    }
    let res: any;
    if (olt.parentRouterId) {
      res = await this.checkOltViaRouter(olt);
    } else {
      res = await this.checkOltLegacy(olt);
      if (res.status === 'OFFLINE' && this.isPrivateHost(olt.ipAddress)) {
        res.message = 'No response. ' + olt.ipAddress + ' is a private IP address that this server cannot reach directly. Select a parent MikroTik router for this OLT: the router will check it for you.';
      }
    }
    const st = await this.onuStats(olt.id);
    if (st) { res.onuActive = st.onuActive; res.onuOffline = st.onuOffline; res.onuLowSignal = st.onuLowSignal; }
    return res;
  }

  // Interfaces (up / down / disabled + byte counters), resource and PPPoE sessions of one router. Never throws.
  async routerLive(router: any, light = false): Promise<any> {
    const now = Date.now();
    if (router.simulation) {
      const t = Math.floor(now / 1000);
      const defs: any[] = [
        { name: 'ether1-WAN', type: 'ether', up: true, rate: 420000, comment: 'Upstream' },
        { name: 'ether2-LAN', type: 'ether', up: true, rate: 180000, comment: '' },
        { name: 'ether3-OLT', type: 'ether', up: true, rate: 260000, comment: 'To OLT' },
        { name: 'sfp1', type: 'ether', up: false, rate: 0, comment: 'Spare' },
        { name: 'bridge-lan', type: 'bridge', up: true, rate: 90000, comment: '' },
      ];
      const interfaces = defs.map((d, i) => ({
        name: d.name, type: d.type, running: d.up, disabled: false, comment: d.comment,
        rxByte: String(t * d.rate + i * 1000 + (d.up ? rnd(0, 400000) : 0)),
        txByte: String(Math.floor(t * d.rate * 0.4) + (d.up ? rnd(0, 150000) : 0)),
      }));
      return {
        ok: true, simulated: true, serverTime: now, message: 'Simulation mode: demo data', interfaces, dynamicCount: 0, pppActive: 42,
        resource: { identity: 'Simulation', version: 'simulation', boardName: 'sim', uptime: '1d 02:11:05', cpuLoad: rnd(5, 25), freeMemory: 180000000, totalMemory: 268435456 },
      };
    }
    const host = String(router.ipAddress || '');
    const port = router.apiPort || 8728;
    const c = new RouterOsClient();
    try {
      try { await c.connect(host, port, 5000); } catch (e: any) { return { ok: false, serverTime: now, message: explainRouterError(e, host, port), interfaces: [] }; }
      try { await c.login(router.username, decryptSecret(router.password || '')); } catch (e: any) { return { ok: false, serverTime: now, message: explainRouterError(e, host, port), interfaces: [] }; }
      let rows: Array<Record<string, string>> = [];
      try {
        rows = await c.talk(['/interface/print']);
      } catch (e: any) {
        return { ok: false, serverTime: now, message: 'Connected, but the interface list could not be read: ' + explainRouterError(e, host, port), interfaces: [] };
      }
      const list = rows.filter((r) => r['dynamic'] !== 'true');
      const interfaces = list.map((r) => ({
        name: r['name'] || '',
        type: r['type'] || '',
        running: r['running'] === 'true',
        disabled: r['disabled'] === 'true',
        comment: r['comment'] || '',
        rxByte: r['rx-byte'] || '0',
        txByte: r['tx-byte'] || '0',
      }));
      const out: any = { ok: true, serverTime: Date.now(), message: 'Connected', interfaces, dynamicCount: rows.length - list.length };
      if (!light) {
        try {
          const id = await c.talk(['/system/identity/print']);
          const rs = await c.talk(['/system/resource/print']);
          const r0: any = rs.length > 0 ? rs[0] : {};
          out.resource = {
            identity: id.length > 0 ? id[0]['name'] || '' : '',
            version: r0['version'] || '',
            boardName: r0['board-name'] || '',
            uptime: r0['uptime'] || '',
            cpuLoad: parseInt(r0['cpu-load'] || '0', 10),
            freeMemory: parseInt(r0['free-memory'] || '0', 10),
            totalMemory: parseInt(r0['total-memory'] || '0', 10),
          };
        } catch (e: any) { /* optional */ }
        try {
          const act = await c.talk(['/ppp/active/print', '=.proplist=.id']);
          out.pppActive = act.length;
        } catch (e: any) { /* optional */ }
      }
      return out;
    } finally {
      c.close();
    }
  }}
