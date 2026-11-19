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
      else if (s[0] === '!trap' || s[0] === '!fatal') throw new Error(attrs['message'] || 'RouterOS error');
      else if (s[0] === '!done') return rows;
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

  async checkOlt(olt: any): Promise<any> {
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
      message: up ? 'Reachable on the network. ONU/signal data needs vendor SNMP (not available yet).' : 'No response from the device',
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
}
