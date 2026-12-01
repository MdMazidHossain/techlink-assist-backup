/* TL_SNMP_V1 - multi vendor OLT poller */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { decryptSecret } from './isp.util';
import { LOW_SIGNAL_DBM, MikrotikService } from './mikrotik.service';
import { SnmpSession, VarBind } from './snmp.client';
import { IFMIB_PROFILE, OLT_PROFILES, OltProfile, toDbm, toMac, toSerial, toText } from './olt-profiles';

const SYS_DESCR = '1.3.6.1.2.1.1.1.0';
const IF_DESCR = '1.3.6.1.2.1.2.2.1.2';
const IF_OPER = '1.3.6.1.2.1.2.2.1.8';
const IF_NAME = '1.3.6.1.2.1.31.1.1.1.1';
const ONU_IF = /(?:e|g|x|xg|xgs)-?pon.*?(\d+(?:\/\d+)*):(\d+)\s*$/i;

export interface OnuRow {
  ponPort: string; onuKey: string; serial: string | null; mac: string | null; name: string | null;
  status: string; rxPowerDbm: number | null; txPowerDbm: number | null;
}
export interface Step { step: string; ok: boolean; detail: string }
export interface Ifaces { names: Map<string, string>; oper: Map<string, number> }
interface ReadResult { onus: OnuRow[]; warnings: string[] }

type Table = Map<string, VarBind>;

export function customProfile(olt: any): OltProfile | null {
  const c: any = olt.customOids || {};
  if (!c.rx && !c.status) return null;
  const list = (v: any) => (v ? [String(v).replace(/^\./, '')] : undefined);
  return {
    key: 'custom', vendor: 'Custom', label: 'Custom OIDs', index: c.index || 'pon.onu', rxScale: c.rxScale || 'auto',
    rx: list(c.rx), tx: list(c.tx), status: list(c.status), mac: list(c.mac), serial: list(c.serial), name: list(c.name),
    onlineValues: String(c.onlineValues || '1').split(',').map((x) => x.trim()).filter(Boolean),
  };
}

// ONU position from the table index
export function parseIndex(profile: OltProfile, key: string, ifs: Ifaces): { id: string; pon: string; onu: string; ifIndex: string } | null {
  const p = key.split('.');
  if (profile.index === 'pon.onu') {
    if (p.length < 2) return null;
    return { id: p[0] + '.' + p[1], pon: p[0], onu: p[1], ifIndex: '' };
  }
  if (profile.index === 'board.pon.onu') {
    if (p.length < 3) return null;
    return { id: p.slice(0, 3).join('.'), pon: p[0] + '/' + p[1], onu: p[2], ifIndex: '' };
  }
  if (profile.index === 'cdata') {
    const d = Number(p[0]);
    if (!isFinite(d)) return null;
    // device index packs slot / PON / ONU in bytes
    if (d > 0xffff) return { id: p[0], pon: String(Math.floor(d / 256) % 256), onu: String(d % 256), ifIndex: '' };
    return { id: p[0], pon: '?', onu: p[0], ifIndex: '' };
  }
  const ifName = ifs.names.get(p[0]) || '';
  if (profile.index === 'ifindex') {
    const m = ifName.match(ONU_IF);
    return { id: p[0], pon: m ? m[1] : '?', onu: m ? m[2] : p[0], ifIndex: p[0] };
  }
  if (p.length < 2) return null;
  const m = ifName.match(/(\d+(?:\/\d+)+)\s*$/);
  return { id: p[0] + '.' + p[1], pon: m ? m[1] : 'if' + p[0], onu: p[1], ifIndex: '' };
}

@Injectable()
export class OltPollerService {
  private running = new Map<string, Promise<any>>();

  constructor(private prisma: PrismaService, private mt: MikrotikService) {}

  private get db(): any { return this.prisma as any; }

  // one poll per OLT at a time
  poll(olt: any): Promise<any> {
    let p = this.running.get(olt.id);
    if (!p) {
      p = this.pollAndSave(olt).finally(() => this.running.delete(olt.id));
      this.running.set(olt.id, p);
    }
    return p;
  }

  isRunning(id: string): boolean { return this.running.has(id); }

  // answers within `ms`, the poll keeps going in the background (the web proxy gives up after 30 s)
  async pollWithin(olt: any, ms: number): Promise<any> {
    const job = this.poll(olt);
    job.catch((e) => console.error('[olt-poller]', String((e && e.message) || e)));
    let timer: any;
    const late = new Promise((resolve) => {
      timer = setTimeout(() => resolve({ running: true, status: olt.status, message: 'Polling is still running. The result will appear here shortly.' }), ms);
    });
    try { return await Promise.race([job, late]); } finally { clearTimeout(timer); }
  }

  private async save(olt: any, res: any, diag: any, extra: any = {}) {
    // updateMany: the OLT may have been deleted while it was being polled
    await this.db.ispOlt.updateMany({
      where: { id: olt.id },
      data: {
        status: res.status, lastPingAt: new Date(), lastPollAt: new Date(), lastMessage: String(res.message).slice(0, 300),
        onuActive: res.onuActive, onuOffline: res.onuOffline, onuLowSignal: res.onuLowSignal,
        lastDiagnostic: diag, ...extra,
      },
    });
    return { ...res, diagnostic: diag };
  }

  private async pollAndSave(olt: any): Promise<any> {
    const steps: Step[] = [];
    const none = { onuActive: null, onuOffline: null, onuLowSignal: null };
    if (olt.simulation) {
      const r = await this.mt.checkOlt(olt);
      steps.push({ step: 'Simulation', ok: true, detail: 'Demo data. No real device was contacted.' });
      return this.save(olt, r, { code: 'SIMULATION', steps }, { detectedProfile: 'simulation' });
    }

    const port = olt.snmpPort || 161;
    let community = 'public';
    try {
      if (olt.snmpCommunity) community = decryptSecret(olt.snmpCommunity);
    } catch (e) {
      steps.push({ step: 'SNMP community', ok: false, detail: 'The saved community could not be decrypted. Edit the OLT and enter it again.' });
      return this.save(olt, { status: 'UNKNOWN', message: steps[0].detail, ...none }, { code: 'BAD_SECRET', steps });
    }

    const snmp = new SnmpSession({ host: olt.ipAddress, port, community, timeoutMs: 2500, retries: 1 });
    try {
      let sysDescr = '';
      try {
        const r = await snmp.get([SYS_DESCR]);
        sysDescr = r.length ? toText(r[0].value).slice(0, 250) : '';
        steps.push({ step: 'SNMP connection', ok: true, detail: 'Reply from ' + olt.ipAddress + ':' + port + (sysDescr ? ' - ' + sysDescr : '') });
      } catch (e: any) {
        const why = e && e.code === 'TIMEOUT'
          ? 'SNMP timeout on ' + olt.ipAddress + ':' + port + '. Check: (1) the community string, (2) SNMP v2c is enabled on the OLT, (3) UDP ' + port + ' is open, (4) this server has a route to the OLT IP, (5) the OLT allows this server IP.'
          : 'SNMP failed: ' + String((e && e.message) || e);
        steps.push({ step: 'SNMP connection', ok: false, detail: why });
        // is the device alive at all? (parent router ping, or a TCP probe)
        const reach: any = await this.mt.checkOlt(olt);
        steps.push({ step: 'Network reachability', ok: reach.status === 'ONLINE', detail: reach.message });
        const msg = reach.status === 'ONLINE'
          ? 'Device is reachable, but SNMP did not answer. ' + why
          : reach.message + ' (SNMP did not answer either.)';
        return this.save(olt, { status: reach.status, message: msg, ...none }, { code: e && e.code === 'TIMEOUT' ? 'SNMP_TIMEOUT' : 'SNMP_ERROR', steps });
      }

      const deadline = Date.now() + 120000;
      const ifs: Ifaces = { names: new Map(), oper: new Map() };
      try {
        let names = await snmp.walk(IF_NAME, 8000, deadline);
        const descr = await snmp.walk(IF_DESCR, 8000, deadline);
        descr.forEach((v, k) => ifs.names.set(k, toText(v.value)));
        names.forEach((v, k) => { const t = toText(v.value); if (t && !ONU_IF.test(ifs.names.get(k) || '')) ifs.names.set(k, t); });
        const oper = await snmp.walk(IF_OPER, 8000, deadline);
        oper.forEach((v, k) => ifs.oper.set(k, Number(v.value)));
        steps.push({ step: 'Interface list', ok: ifs.names.size > 0, detail: ifs.names.size + ' interface(s) read' });
      } catch (e: any) {
        steps.push({ step: 'Interface list', ok: false, detail: String((e && e.message) || e) });
      }

      const custom = customProfile(olt);
      const wanted = olt.oidProfile && olt.oidProfile !== 'auto' ? olt.oidProfile : '';
      let candidates: OltProfile[];
      if (wanted === 'custom') candidates = custom ? [custom] : [];
      else if (wanted) candidates = [...OLT_PROFILES, IFMIB_PROFILE].filter((p) => p.key === wanted);
      else {
        const brand = String(olt.brand || '').toLowerCase();
        const mine = OLT_PROFILES.filter((p) => p.vendor.toLowerCase() === brand);
        const others = OLT_PROFILES.filter((p) => p.vendor.toLowerCase() !== brand);
        candidates = [...(custom ? [custom] : []), ...mine, ...others, IFMIB_PROFILE];
      }
      if (candidates.length === 0) steps.push({ step: 'OID profile', ok: false, detail: 'No usable profile. For "Custom", enter at least an ONU status OID or an Rx power OID.' });

      const tried: string[] = [];
      for (const profile of candidates) {
        tried.push(profile.label);
        let result: ReadResult;
        try {
          result = await this.readProfile(snmp, profile, ifs, deadline);
        } catch (e: any) {
          steps.push({ step: profile.label, ok: false, detail: String((e && e.message) || e) });
          continue;
        }
        if (result.onus.length === 0) {
          steps.push({ step: profile.label, ok: false, detail: result.warnings.join(' ') || 'No ONU found with these OIDs' });
          continue;
        }
        const withRx = result.onus.filter((o) => o.rxPowerDbm !== null).length;
        steps.push({ step: profile.label, ok: true, detail: result.onus.length + ' ONU(s), ' + withRx + ' with a dBm reading. ' + result.warnings.join(' ') });
        await this.replaceOnus(olt, result.onus);
        const active = result.onus.filter((o) => o.status === 'ONLINE').length;
        const offline = result.onus.filter((o) => o.status === 'OFFLINE').length;
        const low = result.onus.filter((o) => o.status === 'ONLINE' && o.rxPowerDbm !== null && o.rxPowerDbm < LOW_SIGNAL_DBM).length;
        const partial = withRx === 0 || result.warnings.length > 0;
        const message = 'SNMP OK (' + profile.label + '): ' + active + ' online, ' + offline + ' offline, ' + low + ' low signal.' +
          (withRx === 0 ? ' No dBm values: this profile / firmware does not give Rx power, set a custom Rx OID.' : '');
        return this.save(olt, { status: 'ONLINE', message, onuActive: active, onuOffline: offline, onuLowSignal: low },
          { code: partial ? 'PARTIAL' : 'OK', steps }, { detectedProfile: profile.key, sysDescr });
      }

      const message = 'SNMP works, but no ONU data was found. Tried: ' + (tried.join(', ') || 'nothing') + '. Add custom OIDs for this model.';
      return this.save(olt, { status: 'ONLINE', message, ...none }, { code: 'NO_ONU_OID', steps }, { detectedProfile: null, sysDescr });
    } finally {
      snmp.close();
    }
  }

  private async readProfile(snmp: SnmpSession, profile: OltProfile, ifs: Ifaces, deadline: number): Promise<ReadResult> {
    const warnings: string[] = [];
    const load = async (label: string, oids?: string[]): Promise<Table> => {
      for (const oid of oids || []) {
        try {
          if (!(await snmp.has(oid))) continue;
          return await snmp.walk(oid, 8000, deadline);
        } catch (e: any) {
          warnings.push(label + ' OID ' + oid + ' failed: ' + String((e && e.message) || e) + '.');
        }
      }
      return new Map();
    };

    const status = await load('Status', profile.status);
    const rx = await load('Rx power', profile.rx);
    const isIfMib = profile.key === IFMIB_PROFILE.key;
    // without a status or Rx table there is nothing to identify ONUs with
    if (!isIfMib && status.size === 0 && rx.size === 0) return { onus: [], warnings: warnings.length ? warnings : ['OIDs not present on this device.'] };
    if (profile.rx && rx.size === 0) warnings.push('Rx power OID returned nothing.');
    if (profile.status && status.size === 0) warnings.push('Status OID returned nothing.');
    const tx = await load('Tx power', profile.tx);
    const mac = await load('MAC', profile.mac);
    const serial = await load('Serial', profile.serial);
    const name = await load('Name', profile.name);

    const onus = new Map<string, OnuRow & { ifIndex: string; rawStatus: string }>();
    const ensure = (key: string) => {
      const x = parseIndex(profile, key, ifs);
      if (!x) return null;
      let o = onus.get(x.id);
      if (!o) {
        o = { ifIndex: x.ifIndex, rawStatus: '', ponPort: x.pon, onuKey: x.pon + ':' + x.onu, serial: null, mac: null, name: null, status: 'UNKNOWN', rxPowerDbm: null, txPowerDbm: null };
        onus.set(x.id, o);
      }
      return o;
    };
    const each = (t: Table, fn: (o: any, v: any) => void) => t.forEach((vb, k) => { const o = ensure(k); if (o) fn(o, vb.value); });

    // BDCOM style: every ONU is also an interface such as "EPON0/1:2" (offline ones included)
    if (profile.index === 'ifindex') ifs.names.forEach((n, k) => { if (ONU_IF.test(n)) { const o = ensure(k); if (o) o.name = n; } });

    each(status, (o, v) => { o.rawStatus = toText(v); });
    each(rx, (o, v) => { o.rxPowerDbm = toDbm(Buffer.isBuffer(v) ? toText(v) : v, profile.rxScale); });
    each(tx, (o, v) => { o.txPowerDbm = toDbm(Buffer.isBuffer(v) ? toText(v) : v, profile.rxScale); });
    each(mac, (o, v) => { o.mac = toMac(v) || null; });
    each(serial, (o, v) => { o.serial = toSerial(v) || null; });
    each(name, (o, v) => { o.name = toText(v) || o.name; });

    const seen = new Set<string>();
    const list: OnuRow[] = [];
    onus.forEach((o, id) => {
      const oper = o.ifIndex ? ifs.oper.get(o.ifIndex) : undefined;
      if (o.rawStatus !== '') o.status = (profile.onlineValues || ['1']).indexOf(o.rawStatus) !== -1 ? 'ONLINE' : 'OFFLINE';
      else if (oper !== undefined) o.status = oper === 1 ? 'ONLINE' : 'OFFLINE';
      else if (o.rxPowerDbm !== null) o.status = 'ONLINE';
      if (o.status === 'OFFLINE') { o.rxPowerDbm = null; o.txPowerDbm = null; }
      const onuKey = seen.has(o.onuKey) ? o.onuKey + '#' + id : o.onuKey;
      seen.add(onuKey);
      list.push({ ponPort: o.ponPort, onuKey, serial: o.serial, mac: o.mac, name: o.name, status: o.status, rxPowerDbm: o.rxPowerDbm, txPowerDbm: o.txPowerDbm });
    });
    return { onus: list, warnings };
  }

  private async replaceOnus(olt: any, onus: OnuRow[]) {
    const exists = await this.db.ispOlt.findUnique({ where: { id: olt.id }, select: { id: true } });
    if (!exists) return;
    const data = onus.map((o) => ({ tenantId: olt.tenantId, oltId: olt.id, ...o }));
    const ops: any[] = [this.db.ispOnu.deleteMany({ where: { oltId: olt.id } })];
    for (let i = 0; i < data.length; i += 500) ops.push(this.db.ispOnu.createMany({ data: data.slice(i, i + 500) }));
    await this.db.$transaction(ops);
  }
}
