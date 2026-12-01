/* TL_SNMP_V1 - minimal SNMP v2c client (UDP). No extra npm package is needed. */
import * as dgram from 'dgram';
import * as net from 'net';

export type SnmpValue = number | string | Buffer | null;
export interface VarBind { oid: string; type: number; value: SnmpValue }

export class SnmpError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

const T_INT = 0x02, T_OCTET = 0x04, T_NULL = 0x05, T_OID = 0x06, T_SEQ = 0x30;
export const T_NO_OBJECT = 0x80, T_NO_INSTANCE = 0x81, T_END_OF_MIB = 0x82;
const PDU_GET = 0xa0, PDU_NEXT = 0xa1, PDU_RESPONSE = 0xa2, PDU_BULK = 0xa5;

function tlv(type: number, body: Buffer): Buffer {
  const n = body.length;
  let head: number[];
  if (n < 128) head = [type, n];
  else if (n < 256) head = [type, 0x81, n];
  else head = [type, 0x82, (n >> 8) & 0xff, n & 0xff];
  return Buffer.concat([Buffer.from(head), body]);
}

function encInt(v: number): Buffer {
  const out: number[] = [];
  let x = v;
  do { out.unshift(x & 0xff); x = Math.floor(x / 256); } while (x > 0);
  if (out[0] & 0x80) out.unshift(0);
  return tlv(T_INT, Buffer.from(out));
}

function encOid(oid: string): Buffer {
  const p = oid.replace(/^\./, '').split('.').map(Number);
  const arcs = [p[0] * 40 + p[1], ...p.slice(2)];
  const out: number[] = [];
  for (let a of arcs) {
    const tmp = [a % 128];
    a = Math.floor(a / 128);
    while (a > 0) { tmp.unshift((a % 128) + 128); a = Math.floor(a / 128); }
    out.push(...tmp);
  }
  return tlv(T_OID, Buffer.from(out));
}

interface Node { type: number; body: Buffer; next: number }

function read(buf: Buffer, off: number): Node {
  if (off + 2 > buf.length) throw new SnmpError('BAD_RESPONSE', 'Truncated SNMP packet');
  const type = buf[off];
  let len = buf[off + 1];
  let p = off + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n < 1 || n > 4 || p + n > buf.length) throw new SnmpError('BAD_RESPONSE', 'Bad SNMP length');
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + buf[p++];
  }
  if (p + len > buf.length) throw new SnmpError('BAD_RESPONSE', 'Truncated SNMP packet');
  return { type, body: buf.subarray(p, p + len), next: p + len };
}

function children(buf: Buffer): Node[] {
  const out: Node[] = [];
  let off = 0;
  while (off < buf.length) { const n = read(buf, off); out.push(n); off = n.next; }
  return out;
}

function decSigned(b: Buffer): number {
  let v = 0;
  for (const x of b) v = v * 256 + x;
  if (b.length > 0 && b[0] & 0x80) v -= Math.pow(256, b.length);
  return v;
}

function decUnsigned(b: Buffer): number {
  let v = 0;
  for (const x of b) v = v * 256 + x;
  return v;
}

function decOid(b: Buffer): string {
  const arcs: number[] = [];
  let v = 0;
  for (const x of b) {
    v = v * 128 + (x & 0x7f);
    if (!(x & 0x80)) { arcs.push(v); v = 0; }
  }
  if (arcs.length === 0) return '';
  const first = arcs[0] < 80 ? Math.floor(arcs[0] / 40) : 2;
  return [first, arcs[0] - first * 40, ...arcs.slice(1)].join('.');
}

function decValue(n: Node): SnmpValue {
  if (n.type === T_INT) return decSigned(n.body);
  if (n.type === T_OCTET) return Buffer.from(n.body);
  if (n.type === T_OID) return decOid(n.body);
  if (n.type === 0x40) return Array.from(n.body).join('.');
  if (n.type === 0x41 || n.type === 0x42 || n.type === 0x43 || n.type === 0x46) return decUnsigned(n.body);
  return null;
}

export interface SnmpOptions { host: string; port?: number; community: string; timeoutMs?: number; retries?: number }

export class SnmpSession {
  private sock: dgram.Socket;
  private reqId = Math.floor(Math.random() * 1000000) + 1;
  private pending = new Map<number, { ok: (v: VarBind[]) => void; fail: (e: Error) => void }>();
  private fatal: Error | null = null;

  constructor(private opts: SnmpOptions) {
    this.sock = dgram.createSocket(net.isIPv6(opts.host) ? 'udp6' : 'udp4');
    this.sock.on('message', (m: Buffer) => this.onMessage(m));
    this.sock.on('error', (e: Error) => {
      this.fatal = e;
      this.pending.forEach((p) => p.fail(e));
      this.pending.clear();
    });
  }

  close() { try { this.sock.close(); } catch (e) { /* already closed */ } }

  private onMessage(m: Buffer) {
    try {
      const msg = children(read(m, 0).body);
      const pdu = msg[2];
      if (!pdu || pdu.type !== PDU_RESPONSE) return;
      const parts = children(pdu.body);
      const id = decSigned(parts[0].body);
      const waiter = this.pending.get(id);
      if (!waiter) return;
      this.pending.delete(id);
      const status = decSigned(parts[1].body);
      if (status !== 0) return waiter.fail(new SnmpError('AGENT_ERROR', 'The device returned SNMP error status ' + status));
      const binds = children(parts[3].body).map((vb) => {
        const kv = children(vb.body);
        return { oid: decOid(kv[0].body), type: kv[1].type, value: decValue(kv[1]) };
      });
      waiter.ok(binds);
    } catch (e) {
      /* ignore a broken packet, the request will time out */
    }
  }

  private send(pduType: number, oids: string[], maxRep = 0): Promise<VarBind[]> {
    const attempts = (this.opts.retries === undefined ? 1 : this.opts.retries) + 1;
    const timeout = this.opts.timeoutMs || 2500;
    const id = ++this.reqId;
    const binds = tlv(T_SEQ, Buffer.concat(oids.map((o) => tlv(T_SEQ, Buffer.concat([encOid(o), tlv(T_NULL, Buffer.alloc(0))])))));
    const pdu = tlv(pduType, Buffer.concat([encInt(id), encInt(0), encInt(maxRep), binds]));
    const packet = tlv(T_SEQ, Buffer.concat([encInt(1), tlv(T_OCTET, Buffer.from(this.opts.community, 'utf8')), pdu]));
    return new Promise((resolve, reject) => {
      let tries = 0;
      let timer: NodeJS.Timeout | undefined;
      const done = (fn: () => void) => { if (timer) clearTimeout(timer); this.pending.delete(id); fn(); };
      const attempt = () => {
        if (this.fatal) return done(() => reject(this.fatal as Error));
        if (tries++ >= attempts) return done(() => reject(new SnmpError('TIMEOUT', 'No SNMP reply from ' + this.opts.host + ':' + (this.opts.port || 161))));
        this.sock.send(packet, this.opts.port || 161, this.opts.host, (err) => { if (err) done(() => reject(err)); });
        timer = setTimeout(attempt, timeout);
      };
      this.pending.set(id, { ok: (v) => done(() => resolve(v)), fail: (e) => done(() => reject(e)) });
      attempt();
    });
  }

  get(oids: string[]) { return this.send(PDU_GET, oids); }

  // true when the device has at least one value under this OID
  async has(base: string): Promise<boolean> {
    const r = await this.send(PDU_NEXT, [base]);
    return r.length > 0 && r[0].type !== T_END_OF_MIB && r[0].oid.indexOf(base + '.') === 0;
  }

  // All values under one OID. Key = the part of the OID after the base (the table index).
  async walk(base: string, limit = 8000, deadline = Date.now() + 60000): Promise<Map<string, VarBind>> {
    const out = new Map<string, VarBind>();
    let cur = base;
    let bulk = 20;
    while (out.size < limit) {
      if (Date.now() > deadline) throw new SnmpError('TOO_SLOW', 'Reading the OLT took too long (OID ' + base + ')');
      let rows: VarBind[];
      try {
        rows = bulk > 1 ? await this.send(PDU_BULK, [cur], bulk) : await this.send(PDU_NEXT, [cur]);
      } catch (e: any) {
        // some OLT agents cannot answer large GetBulk requests: retry one by one
        if (bulk > 1) { bulk = 1; continue; }
        throw e;
      }
      if (rows.length === 0) break;
      for (const r of rows) {
        if (r.type === T_END_OF_MIB || r.oid.indexOf(base + '.') !== 0) return out;
        const key = r.oid.slice(base.length + 1);
        if (out.has(key)) return out;
        if (r.type !== T_NO_OBJECT && r.type !== T_NO_INSTANCE) out.set(key, r);
        cur = r.oid;
      }
    }
    return out;
  }
}
