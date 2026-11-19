import { BadRequestException, ForbiddenException } from '@nestjs/common';
import * as crypto from 'crypto';

export const SUB_STATUSES = ['ACTIVE', 'EXPIRED', 'SUSPENDED', 'PENDING'];
export const PAY_METHODS = ['CASH', 'BKASH', 'NAGAD', 'BANK'];
export const MONTH_RX = /^\d{4}-(0[1-9]|1[0-2])$/;

// Company Admin and Technician can read, only the Company Admin can change
export function assertRead(req: any) {
  const r = req.user && req.user.role;
  if (r !== 'COMPANY_ADMIN' && r !== 'TECHNICIAN') throw new ForbiddenException('You are not allowed to open this');
}
export function assertWrite(req: any) {
  if (!req.user || req.user.role !== 'COMPANY_ADMIN') throw new ForbiddenException('Only a Company Admin can do this');
}

export function str(v: any): string {
  return v === undefined || v === null ? '' : String(v).trim();
}

// ---------- secrets (PPPoE / router passwords) are stored encrypted ----------
function secretKey(): Buffer {
  const raw = process.env.ISP_SECRET_KEY || process.env.JWT_SECRET || 'itsm-pro-super-secret-key-change-this';
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', secretKey(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  const tag = c.getAuthTag();
  return 'enc:v1:' + iv.toString('base64') + '.' + tag.toString('base64') + '.' + enc.toString('base64');
}

export function decryptSecret(stored: string): string {
  if (!stored || stored.indexOf('enc:v1:') !== 0) return stored || '';
  const parts = stored.slice(7).split('.');
  const d = crypto.createDecipheriv('aes-256-gcm', secretKey(), Buffer.from(parts[0], 'base64'));
  d.setAuthTag(Buffer.from(parts[1], 'base64'));
  return Buffer.concat([d.update(Buffer.from(parts[2], 'base64')), d.final()]).toString('utf8');
}

// ---------- subscriber input ----------
export function subscriberData(body: any, partial: boolean): any {
  const b = body || {};
  const out: any = {};
  const has = (k: string) => b[k] !== undefined;

  if (!partial || has('name')) {
    const v = str(b.name);
    if (!v) throw new BadRequestException('Name is required');
    out.name = v;
  }
  if (!partial || has('phone')) {
    const v = str(b.phone);
    if (!v) throw new BadRequestException('Phone is required');
    out.phone = v;
  }
  ['email', 'address', 'zone', 'subZone', 'staticIp', 'onuMac', 'oltPort'].forEach((k) => {
    if (has(k)) out[k] = str(b[k]) || null;
  });
  if (out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) throw new BadRequestException('Email address is not valid');

  if (has('pppoeUsername')) out.pppoeUsername = str(b.pppoeUsername) || null;
  if (has('pppoePassword') && str(b.pppoePassword)) out.pppoePassword = encryptSecret(String(b.pppoePassword));

  [['gpsLat', 90], ['gpsLng', 180]].forEach((pair: any) => {
    const k = pair[0];
    if (!has(k)) return;
    if (b[k] === null || b[k] === '') { out[k] = null; return; }
    const n = Number(b[k]);
    if (!isFinite(n) || Math.abs(n) > pair[1]) throw new BadRequestException(k + ' is not a valid coordinate');
    out[k] = n;
  });

  if (has('status')) {
    const s = str(b.status).toUpperCase();
    if (SUB_STATUSES.indexOf(s) === -1) throw new BadRequestException('Invalid status');
    out.status = s;
  }
  if (has('billingDay')) {
    const n = parseInt(String(b.billingDay), 10);
    if (!isFinite(n) || n < 1 || n > 28) throw new BadRequestException('Billing day must be between 1 and 28');
    out.billingDay = n;
  }
  if (has('packageId')) out.packageId = str(b.packageId);
  if (has('routerId')) out.routerId = str(b.routerId) || null;
  return out;
}

// An invoice for month M is due on the subscriber's billing day of month M
export function isOverdue(billingMonth: string, billingDay: number, now: Date): boolean {
  const parts = billingMonth.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const due = new Date(Date.UTC(y, m - 1, Math.min(Math.max(billingDay || 1, 1), 28), 23, 59, 59));
  return now.getTime() > due.getTime();
}

export function publicSubscriber(s: any): any {
  const { pppoePassword, ...rest } = s;
  return { ...rest, hasPassword: !!pppoePassword };
}
