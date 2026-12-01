/* TL_SNMP_V1 - OLT vendor profiles.
   The vendor OIDs below come from public community / vendor MIB references. Firmware versions differ,
   so every profile is probed before it is used, and custom OIDs can always override them. */

// how the table index (the part after the OID) identifies an ONU
export type IndexMode = 'pon.onu' | 'board.pon.onu' | 'ifindex' | 'ifindex.onu' | 'cdata';

export interface OltProfile {
  key: string;
  vendor: string;
  label: string;
  index: IndexMode;
  rx?: string[];
  tx?: string[];
  status?: string[];
  onlineValues?: string[];
  mac?: string[];
  serial?: string[];
  name?: string[];
  rxScale: 'auto' | '1' | '0.1' | '0.01' | '0.001' | 'zte';
}

const E = '1.3.6.1.4.1.';

export const OLT_PROFILES: OltProfile[] = [
  {
    key: 'bdcom-epon', vendor: 'BDCOM', label: 'BDCOM EPON', index: 'ifindex', rxScale: '0.1',
    rx: [E + '3320.101.10.5.1.5'], mac: [E + '3320.101.10.1.1.3'],
  },
  {
    key: 'huawei-gpon', vendor: 'Huawei', label: 'Huawei GPON (MA56xx)', index: 'ifindex.onu', rxScale: '0.01',
    rx: [E + '2011.6.128.1.1.2.51.1.4'], tx: [E + '2011.6.128.1.1.2.51.1.3'],
    status: [E + '2011.6.128.1.1.2.46.1.15'], onlineValues: ['1'],
    serial: [E + '2011.6.128.1.1.2.43.1.3'], name: [E + '2011.6.128.1.1.2.43.1.9'],
  },
  {
    key: 'huawei-epon', vendor: 'Huawei', label: 'Huawei EPON', index: 'ifindex.onu', rxScale: '0.01',
    rx: [E + '2011.6.128.1.1.2.104.1.5'], name: [E + '2011.6.128.1.1.2.53.1.9'],
  },
  {
    key: 'zte-gpon', vendor: 'ZTE', label: 'ZTE GPON (C3xx)', index: 'ifindex.onu', rxScale: 'zte',
    rx: [E + '3902.1012.3.50.12.1.1.10'], status: [E + '3902.1012.3.28.2.1.4'], onlineValues: ['3'],
    name: [E + '3902.1012.3.28.1.1.2'], serial: [E + '3902.1012.3.28.1.1.5'],
  },
  {
    key: 'vsol-epon', vendor: 'VSOL', label: 'VSOL EPON (V1600D)', index: 'pon.onu', rxScale: 'auto',
    rx: [E + '37950.1.1.5.12.2.1.8.1.7'], tx: [E + '37950.1.1.5.12.2.1.8.1.6'],
  },
  {
    key: 'cdata-nscrtv', vendor: 'C-Data', label: 'C-Data EPON (17409 MIB)', index: 'cdata', rxScale: '0.01',
    rx: [E + '17409.2.3.4.2.1.4'], tx: [E + '17409.2.3.4.2.1.5'],
    status: [E + '17409.2.3.4.1.1.8'], onlineValues: ['1'],
    mac: [E + '17409.2.3.4.1.1.7'], name: [E + '17409.2.3.4.1.1.2'],
  },
  {
    key: 'cdata-25355', vendor: 'C-Data', label: 'C-Data / Hioso EPON (25355 MIB)', index: 'board.pon.onu', rxScale: 'auto',
    rx: [E + '25355.3.2.6.14.2.1.8'], tx: [E + '25355.3.2.6.14.2.1.4'],
    status: [E + '25355.3.2.6.3.2.1.39'], onlineValues: ['1'],
    serial: [E + '25355.3.2.6.3.2.1.11'], name: [E + '25355.3.2.6.3.2.1.37'],
  },
];

// Works on many OLTs: ONU interfaces listed in the standard IF-MIB (status only, no dBm)
export const IFMIB_PROFILE: OltProfile = {
  key: 'generic-ifmib', vendor: 'Generic', label: 'Generic (standard IF-MIB, status only)', index: 'ifindex', rxScale: 'auto',
};

export const INDEX_MODES: IndexMode[] = ['pon.onu', 'board.pon.onu', 'ifindex', 'ifindex.onu', 'cdata'];
export const RX_SCALES = ['auto', '1', '0.1', '0.01', '0.001', 'zte'];

// Returns a dBm number, or null when the device says "no reading"
export function toDbm(raw: any, scale: string): number | null {
  if (raw === null || raw === undefined) return null;
  let v: number;
  if (typeof raw === 'number') {
    v = raw;
  } else {
    const s = String(raw).replace(/\0/g, '').trim();
    const withUnit = s.match(/(-?\d+(?:\.\d+)?)\s*\(?\s*dbm/i);
    if (withUnit) return inRange(Number(withUnit[1]));
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    v = Number(s);
    if (s.indexOf('.') !== -1) return inRange(v);
  }
  if (!isFinite(v) || Math.abs(v) >= 2147483647) return null;
  if (scale === 'zte') {
    if (v < 0 || v >= 65535) return null;
    return inRange((v > 30000 ? v - 65536 : v) * 0.002 - 30);
  }
  if (scale === 'auto') {
    if (v === 0) return null;
    if (Math.abs(v) <= 50) return inRange(v);
    return inRange(Math.abs(v) <= 500 ? v / 10 : v / 100);
  }
  return inRange(v * Number(scale));
}

function inRange(v: number): number | null {
  if (!isFinite(v) || v < -50 || v > 15) return null;
  return Math.round(v * 100) / 100;
}

export function toText(raw: any): string {
  if (raw === null || raw === undefined) return '';
  if (Buffer.isBuffer(raw)) {
    const s = raw.toString('utf8').replace(/\0+$/, '');
    return /^[\x20-\x7e]*$/.test(s) ? s.trim() : raw.toString('hex').toUpperCase();
  }
  return String(raw).trim();
}

export function toMac(raw: any): string {
  if (Buffer.isBuffer(raw) && raw.length === 6) return Array.from(raw).map((b) => b.toString(16).padStart(2, '0')).join(':').toUpperCase();
  return toText(raw);
}

// GPON serials arrive as 8 bytes: 4 letters (vendor) + 4 binary bytes
export function toSerial(raw: any): string {
  if (Buffer.isBuffer(raw) && raw.length === 8 && /^[A-Za-z]{4}$/.test(raw.subarray(0, 4).toString('latin1'))) {
    return raw.subarray(0, 4).toString('latin1') + raw.subarray(4).toString('hex').toUpperCase();
  }
  return toText(raw);
}
