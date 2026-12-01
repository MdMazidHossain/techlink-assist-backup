/* TL_TWO_WAY_SYNC */
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as Papa from 'papaparse';
import { PrismaService } from '../prisma/prisma.service';
import { RouterOsClient, explainRouterError } from './mikrotik.service';
import { decryptSecret, encryptSecret, str } from './isp.util';

const CODE_RX = /^CUS-(\d+)$/;
const MAX_SYNC = 5000;
const MAX_IMPORT = 2000;
const AUTO = '__AUTO__'; // mapping value meaning "+ Auto-create package from profile"
const IMPORT_COLUMNS = [
  'name', 'phone', 'address', 'area', 'packageName', 'pppoeUsername', 'pppoePassword', 'connectionType', 'billingDate',
];

function fmtCode(n: number): string {
  return 'CUS-' + String(n).padStart(4, '0');
}

function randomPassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(10);
  let out = '';
  for (let i = 0; i < 10; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function errMsg(e: any): string {
  return String((e && e.message) || e);
}

// Guess the speed (Mbps): first from the MikroTik rate-limit ("10M/10M"), then from digits in the name
function guessMbps(name: string, rateLimit: string): number {
  const toMbps = (v: string): number => {
    const m = /^(\d+(?:\.\d+)?)([kKmMgG]?)$/.exec(v.trim());
    if (!m) return 0;
    const n = parseFloat(m[1]);
    const u = m[2].toLowerCase();
    return u === 'k' ? n / 1024 : u === 'g' ? n * 1000 : u === 'm' ? n : n / 1000000;
  };
  const parts = String(rateLimit || '').trim().split(' ')[0].split('/');
  let best = 0;
  parts.forEach((p) => {
    const v = toMbps(p);
    const r = v > 0 ? Math.max(1, Math.round(v)) : 0;
    if (r > best) best = r;
  });
  if (best > 0) return best;
  const m = /(\d+)/.exec(String(name || ''));
  if (m && parseInt(m[1], 10) > 0) return parseInt(m[1], 10);
  return 10;
}

@Injectable()
export class IspSyncService {
  constructor(private prisma: PrismaService) {}

  private get db(): any {
    return this.prisma as any;
  }

  // ================= CUSTOMER CODES (CUS-0001) =================
  private async maxCode(tenantId: string): Promise<number> {
    const rows: any[] = await this.db.ispSubscriber.findMany({
      where: { tenantId, customerCode: { startsWith: 'CUS-' } },
      select: { customerCode: true },
    });
    let max = 0;
    rows.forEach((r) => {
      const m = CODE_RX.exec(r.customerCode || '');
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > max) max = n;
      }
    });
    return max;
  }

  async next(tenantId: string): Promise<string> {
    return fmtCode((await this.maxCode(tenantId)) + 1);
  }

  // gives a code to every existing subscriber that has none (oldest first)
  async assignMissing(tenantId: string) {
    const rows: any[] = await this.db.ispSubscriber.findMany({
      where: { tenantId, customerCode: null },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
    let n = await this.maxCode(tenantId);
    let assigned = 0;
    for (const r of rows) {
      try {
        await this.db.ispSubscriber.update({ where: { id: r.id }, data: { customerCode: fmtCode(n + 1) } });
        n++;
        assigned++;
      } catch (e: any) {
        console.error('[isp] customer code failed:', errMsg(e));
      }
    }
    return { assigned };
  }

  // ================= ROUTER HELPERS =================
  private async getRouter(tenantId: string, routerId: string): Promise<any> {
    if (!routerId) throw new BadRequestException('Please choose a router');
    const r = await this.db.ispRouter.findFirst({ where: { id: routerId, tenantId } });
    if (!r) throw new NotFoundException('Router not found');
    return r;
  }

  private async openRouter(router: any): Promise<RouterOsClient> {
    const c = new RouterOsClient();
    try {
      await c.connect(router.ipAddress, router.apiPort || 8728, 5000);
      await c.login(router.username, decryptSecret(router.password || ''));
      return c;
    } catch (e: any) {
      c.close();
      throw new BadRequestException('Could not connect to the router: ' + explainRouterError(e, router.ipAddress, router.apiPort || 8728));
    }
  }

  private async readSecrets(router: any, packages: any[]): Promise<{ rows: any[]; simulated: boolean; profiles: Map<string, any> }> {
    if (router.simulation) {
      const names: string[] = packages.map((p) => p.mikrotikProfile).filter((x) => !!x);
      if (names.length === 0) names.push('10M', '20M');
      const rows: any[] = [];
      const profiles = new Map<string, any>();
      let i = 1;
      names.slice(0, 5).forEach((pf) => {
        profiles.set(pf, { name: pf, rateLimit: '', pool: 'sim-pool', localAddress: '' });
        for (let k = 0; k < 2; k++) {
          rows.push({ name: 'sim-user-' + i, password: 'sim' + i + 'pass', profile: pf, service: 'pppoe', disabled: 'false', comment: 'Simulated user ' + i });
          i++;
        }
      });
      return { rows, simulated: true, profiles };
    }
    const c = await this.openRouter(router);
    try {
      const rows = await c.talk(['/ppp/secret/print']);
      const profiles = new Map<string, any>();
      try {
        const pr = await c.talk(['/ppp/profile/print']);
        pr.forEach((p) => {
          if (p['name']) profiles.set(String(p['name']), { name: p['name'], rateLimit: p['rate-limit'] || '', pool: p['remote-address'] || '', localAddress: p['local-address'] || '' });
        });
      } catch (e: any) {
        // the profile list is optional information
      }
      return { rows, simulated: false, profiles };
    } catch (e: any) {
      throw new BadRequestException('Could not read PPP secrets from the router: ' + explainRouterError(e));
    } finally {
      c.close();
    }
  }

  // ================= SYNC FROM MIKROTIK =================
  private async analyse(tenantId: string, router: any, mappingIn: any) {
    const mapping: Record<string, any> = mappingIn && typeof mappingIn === 'object' ? mappingIn : {};
    const packages: any[] = await this.db.ispPackage.findMany({
      where: { tenantId },
      select: { id: true, name: true, mikrotikProfile: true },
      orderBy: { name: 'asc' },
    });
    const byProfile = new Map<string, any>();
    const byName = new Map<string, any>();
    const byId = new Map<string, any>();
    packages.forEach((p) => {
      byId.set(p.id, p);
      byName.set(String(p.name).trim().toLowerCase(), p);
      if (p.mikrotikProfile) byProfile.set(String(p.mikrotikProfile).trim().toLowerCase(), p);
    });

    const pkgFor = (profile: string): any => {
      const key = String(profile).trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(mapping, profile)) {
        const id = String(mapping[profile] || '');
        if (id === AUTO) {
          // never create a second package for the same profile
          const ex = byProfile.get(key) || byName.get(key);
          return ex || { id: AUTO, name: profile, mikrotikProfile: profile, auto: true };
        }
        return id ? byId.get(id) || null : null;
      }
      return byProfile.get(key) || null;
    };

    const read = await this.readSecrets(router, packages);
    if (read.rows.length > MAX_SYNC) {
      throw new BadRequestException('The router has more than ' + MAX_SYNC + ' PPP secrets. Please contact support.');
    }

    const existing: any[] = await this.db.ispSubscriber.findMany({
      where: { tenantId, pppoeUsername: { not: null } },
      select: { pppoeUsername: true },
    });
    const used = new Set<string>(existing.map((e) => String(e.pppoeUsername)));

    const fresh: any[] = [];
    const dupNames: string[] = [];
    let duplicates = 0;
    let otherService = 0;
    const seen = new Set<string>();
    read.rows.forEach((r) => {
      const name = String(r.name || '').trim();
      if (!name || seen.has(name)) return;
      seen.add(name);
      const service = String(r.service || '').toLowerCase();
      if (service !== '' && service !== 'pppoe' && service !== 'any') { otherService++; return; }
      if (used.has(name)) { duplicates++; dupNames.push(name); return; }
      fresh.push({
        name,
        password: String(r.password || ''),
        profile: String(r.profile || 'default'),
        disabled: String(r.disabled) === 'true',
        comment: String(r.comment || '').trim(),
      });
    });

    return { packages, pkgFor, fresh, duplicates, dupNames, otherService, total: seen.size, simulated: read.simulated, profiles: read.profiles };
  }

  async preview(tenantId: string, routerId: string, mapping: any) {
    const router = await this.getRouter(tenantId, routerId);
    const a = await this.analyse(tenantId, router, mapping);

    const groups = new Map<string, any>();
    a.fresh.forEach((it) => {
      const info = a.profiles.get(it.profile) || {};
      const g = groups.get(it.profile) || {
        profile: it.profile, count: 0, packageId: '', packageName: '', willCreate: false,
        rateLimit: info.rateLimit || '', pool: info.pool || '', suggestedMbps: guessMbps(it.profile, info.rateLimit || ''),
      };
      g.count++;
      groups.set(it.profile, g);
    });
    const profiles: any[] = [];
    groups.forEach((g) => {
      const p = a.pkgFor(g.profile);
      g.packageId = p ? p.id : '';
      g.packageName = p ? p.name : '';
      g.willCreate = !!(p && p.auto);
      profiles.push(g);
    });
    profiles.sort((x, y) => y.count - x.count);

    const mappedCount = a.fresh.filter((it) => !!a.pkgFor(it.profile)).length;
    return {
      router: { id: router.id, name: router.name, simulation: !!router.simulation },
      simulated: a.simulated,
      totalOnRouter: a.total,
      newCount: a.fresh.length,
      duplicateCount: a.duplicates,
      duplicateSample: a.dupNames.slice(0, 50),
      otherServiceCount: a.otherService,
      mappedCount,
      unmappedCount: a.fresh.length - mappedCount,
      autoValue: AUTO,
      profiles,
      packages: a.packages.map((p) => {
        const info = p.mikrotikProfile ? a.profiles.get(p.mikrotikProfile) : null;
        return { ...p, pool: info ? info.pool || '' : '', rateLimit: info ? info.rateLimit || '' : '', profileOnRouter: !!info };
      }),
      sample: a.fresh.slice(0, 100).map((it) => {
        const p = a.pkgFor(it.profile);
        return { name: it.name, comment: it.comment, profile: it.profile, disabled: it.disabled, packageName: p ? p.name : '' };
      }),
    };
  }

  async confirm(tenantId: string, routerId: string, mapping: any, saveMapping: boolean) {
    const router = await this.getRouter(tenantId, routerId);
    const a = await this.analyse(tenantId, router, mapping);
    const mapObj: Record<string, any> = mapping && typeof mapping === 'object' ? mapping : {};

    // 1) "+ Auto-create package from profile": reuse an existing package, otherwise create one
    const autoMap = new Map<string, any>();
    const packagesCreated: string[] = [];
    const packagesReused: string[] = [];
    const autoProfiles = new Set<string>();
    a.fresh.forEach((it) => {
      if (Object.prototype.hasOwnProperty.call(mapObj, it.profile) && String(mapObj[it.profile]) === AUTO) autoProfiles.add(it.profile);
    });
    for (const profile of Array.from(autoProfiles)) {
      const ex = a.pkgFor(profile);
      if (ex && !ex.auto) {
        if (!ex.mikrotikProfile) {
          try {
            await this.db.ispPackage.update({ where: { id: ex.id }, data: { mikrotikProfile: profile } });
            ex.mikrotikProfile = profile;
          } catch (e: any) {
            console.error('[isp] mapping save failed:', errMsg(e));
          }
        }
        autoMap.set(profile, ex);
        packagesReused.push(ex.name);
        continue;
      }
      const info = a.profiles.get(profile) || {};
      try {
        const made = await this.db.ispPackage.create({
          data: { tenantId, name: profile, bandwidthMbps: guessMbps(profile, info.rateLimit || ''), monthlyPrice: 0, mikrotikProfile: profile },
        });
        autoMap.set(profile, made);
        packagesCreated.push(profile);
      } catch (e: any) {
        const again = await this.db.ispPackage.findFirst({ where: { tenantId, name: profile } });
        if (again) { autoMap.set(profile, again); packagesReused.push(again.name); }
        else console.error('[isp] auto package failed:', errMsg(e));
      }
    }

    // 2) remember the chosen mapping inside the package (only when the package has no profile yet)
    if (saveMapping) {
      const done = new Set<string>();
      for (const it of a.fresh) {
        const p = autoMap.get(it.profile) || a.pkgFor(it.profile);
        if (p && !p.auto && !p.mikrotikProfile && !done.has(p.id)) {
          done.add(p.id);
          try {
            await this.db.ispPackage.update({ where: { id: p.id }, data: { mikrotikProfile: it.profile } });
            p.mikrotikProfile = it.profile;
          } catch (e: any) {
            console.error('[isp] mapping save failed:', errMsg(e));
          }
        }
      }
    }

    // 3) save the new customers
    let n = await this.maxCode(tenantId);
    let created = 0;
    let skippedUnmapped = 0;
    const failed: any[] = [];

    for (const it of a.fresh) {
      const pkg = autoMap.get(it.profile) || a.pkgFor(it.profile);
      if (!pkg || pkg.auto) { skippedUnmapped++; continue; }
      try {
        await this.db.ispSubscriber.create({
          data: {
            tenantId,
            packageId: pkg.id,
            routerId: router.id,
            customerCode: fmtCode(n + 1),
            name: it.comment ? it.comment.slice(0, 120) : it.name,
            phone: '',
            pppoeUsername: it.name,
            pppoePassword: it.password ? encryptSecret(it.password) : null,
            status: it.disabled ? 'SUSPENDED' : 'ACTIVE',
            billingDay: 1,
            mikrotikSyncStatus: 'PUSHED', // the user already exists on the router
            mikrotikSyncedAt: new Date(),
          },
        });
        n++;
        created++;
      } catch (e: any) {
        failed.push({ name: it.name, reason: e && e.code === 'P2002' ? 'Duplicate PPPoE username or customer ID' : 'Could not save this user' });
      }
    }

    return {
      created,
      packagesCreated,
      packagesReused,
      skippedDuplicates: a.duplicates,
      skippedDuplicateList: a.dupNames.slice(0, 200),
      skippedUnmapped,
      skippedOtherService: a.otherService,
      failedCount: failed.length,
      failed: failed.slice(0, 200),
      simulated: a.simulated,
    };
  }

  // ================= SMART BULK IMPORT (CSV) =================
  templateCsv(): string {
    return '\uFEFF' + IMPORT_COLUMNS.join(',') + '\r\n';
  }

  async importCsv(tenantId: string, file: Buffer, opts: { routerId?: string; defaultPackageId?: string }) {
    if (file.length >= 2 && file[0] === 0x50 && file[1] === 0x4b) {
      throw new BadRequestException('This is an Excel (.xlsx) file. In Excel use Save As > CSV UTF-8, then upload the CSV file.');
    }
    const text = file.toString('utf8').replace(/^\uFEFF/, '');
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h: string) => {
        const key = h.replace(/^\uFEFF/, '').trim().toLowerCase();
        return IMPORT_COLUMNS.find((c) => c.toLowerCase() === key) || h.trim();
      },
    });
    const fields: string[] = parsed.meta.fields || [];
    if (fields.indexOf('name') === -1) {
      throw new BadRequestException('Missing column: name. Please use the downloaded template.');
    }
    const defaultPkgId = str(opts.defaultPackageId);
    if (fields.indexOf('packageName') === -1 && !defaultPkgId) {
      throw new BadRequestException('Missing column: packageName (or choose a default package).');
    }
    const rows = parsed.data;
    if (rows.length === 0) throw new BadRequestException('The file has no rows');
    if (rows.length > MAX_IMPORT) throw new BadRequestException('Maximum ' + MAX_IMPORT + ' rows per file. Please split the file.');

    const packages: any[] = await this.db.ispPackage.findMany({ where: { tenantId } });
    const pkgByName = new Map<string, any>();
    const pkgByProfile = new Map<string, any>();
    const register = (p: any) => {
      pkgByName.set(String(p.name).trim().toLowerCase(), p);
      if (p.mikrotikProfile) pkgByProfile.set(String(p.mikrotikProfile).trim().toLowerCase(), p);
    };
    packages.forEach(register);
    let defaultPkg: any = null;
    if (defaultPkgId) {
      defaultPkg = packages.find((p) => p.id === defaultPkgId) || null;
      if (!defaultPkg) throw new BadRequestException('The default package was not found');
    }

    const existing: any[] = await this.db.ispSubscriber.findMany({
      where: { tenantId, pppoeUsername: { not: null } },
      select: { pppoeUsername: true },
    });
    const used = new Set<string>(existing.map((e) => String(e.pppoeUsername)));

    // The router may be offline: customers are still saved, the push is marked FAILED and can be retried later
    let router: any = null;
    let client: RouterOsClient | null = null;
    let routerError = '';
    const routerId = str(opts.routerId);
    if (routerId) {
      router = await this.getRouter(tenantId, routerId);
      if (!router.simulation) {
        try {
          client = await this.openRouter(router);
        } catch (e: any) {
          routerError = errMsg(e);
        }
      }
    }

    let n = await this.maxCode(tenantId);
    let created = 0;
    let provisioned = 0;
    let simulatedCount = 0;
    const failed: any[] = [];
    const skipped: any[] = [];
    const warnings: any[] = [];
    const pushFailed: any[] = [];
    const packagesCreated: string[] = [];

    try {
      for (let i = 0; i < rows.length; i++) {
        const r: any = rows[i];
        const get = (k: string) => str(r[k]);
        const row = i + 2; // row 1 of the file is the header
        const name = get('name');
        const fail = (reason: string) => { failed.push({ row, name, reason }); };

        if (!name) { fail('Name is required'); continue; }

        const username = get('pppoeUsername');
        if (username && used.has(username)) { skipped.push({ row, name, reason: 'Duplicate PPPoE username (' + username + ')' }); continue; }

        let billingDay = 1;
        if (get('billingDate')) {
          billingDay = parseInt(get('billingDate'), 10);
          if (!isFinite(billingDay) || billingDay < 1 || billingDay > 28) { fail('Billing date must be a number from 1 to 28'); continue; }
        }

        // package: by name or by MikroTik profile; created automatically when it does not exist
        const pkgName = get('packageName');
        let pkg: any = null;
        if (pkgName) {
          pkg = pkgByName.get(pkgName.toLowerCase()) || pkgByProfile.get(pkgName.toLowerCase()) || null;
          if (!pkg) {
            const m = /(\d+)/.exec(pkgName);
            const mbps = m && parseInt(m[1], 10) > 0 ? parseInt(m[1], 10) : 10;
            try {
              pkg = await this.db.ispPackage.create({
                data: { tenantId, name: pkgName, bandwidthMbps: mbps, monthlyPrice: 0, mikrotikProfile: pkgName },
              });
              register(pkg);
              packagesCreated.push(pkgName);
            } catch (e: any) {
              fail('Could not create package "' + pkgName + '"');
              continue;
            }
          }
        } else if (defaultPkg) {
          pkg = defaultPkg;
        } else {
          fail('Package name is required');
          continue;
        }

        const ctype = (get('connectionType') || 'PPPOE').toUpperCase();
        const plainPw = get('pppoePassword') || randomPassword();

        // provisioning on the MikroTik router (PPPoE only)
        let didProvision = false;
        let pushStatus: string | null = null;
        let pushError: string | null = null;
        if (username && ctype === 'PPPOE' && router) {
          if (router.simulation) {
            simulatedCount++;
            pushStatus = 'PUSHED';
          } else if (!client) {
            pushStatus = 'FAILED';
            pushError = routerError || 'Router is not connected';
            pushFailed.push({ row, name, reason: pushError });
          } else {
            const words = ['/ppp/secret/add', '=name=' + username, '=password=' + plainPw, '=service=pppoe'];
            if (pkg.mikrotikProfile) words.push('=profile=' + pkg.mikrotikProfile);
            else warnings.push({ row, name, reason: 'Package has no MikroTik profile, the router default profile is used' });
            try {
              await client.talk(words);
              didProvision = true;
              pushStatus = 'PUSHED';
            } catch (e: any) {
              const msg = errMsg(e);
              if (/already/i.test(msg)) {
                pushStatus = 'PUSHED';
                warnings.push({ row, name, reason: 'PPPoE user already exists on the router, linked without changes' });
              } else {
                pushStatus = 'FAILED';
                pushError = explainRouterError(e, router.ipAddress, router.apiPort || 8728);
                pushFailed.push({ row, name, reason: pushError });
              }
            }
          }
        } else if (router && ctype === 'PPPOE' && !username) {
          warnings.push({ row, name, reason: 'No PPPoE username, not created on the router' });
        }

        try {
          await this.db.ispSubscriber.create({
            data: {
              tenantId,
              packageId: pkg.id,
              routerId: router ? router.id : null,
              customerCode: fmtCode(n + 1),
              name,
              phone: get('phone'),
              address: get('address') || null,
              zone: get('area') || null,
              pppoeUsername: username || null,
              pppoePassword: username ? encryptSecret(plainPw) : null,
              status: 'ACTIVE',
              billingDay,
              mikrotikSyncStatus: pushStatus,
              mikrotikSyncError: pushError,
              mikrotikSyncedAt: pushStatus === 'PUSHED' ? new Date() : null,
            },
          });
          n++;
          created++;
          if (username) used.add(username);
          if (didProvision) provisioned++;
        } catch (e: any) {
          // undo the router change so the router and the database stay the same
          if (didProvision && client) {
            try {
              const found = await client.talk(['/ppp/secret/print', '?name=' + username]);
              if (found.length > 0) await client.talk(['/ppp/secret/remove', '=.id=' + found[0]['.id']]);
            } catch (e2: any) {
              console.error('[isp] rollback failed:', errMsg(e2));
            }
          }
          fail(e && e.code === 'P2002' ? 'Duplicate PPPoE username or customer ID' : 'Could not save this subscriber');
        }
      }
    } finally {
      if (client) client.close();
    }

    return {
      total: rows.length,
      created,
      provisioned,
      simulatedCount,
      skippedCount: skipped.length,
      failedCount: failed.length,
      pushFailedCount: pushFailed.length,
      packagesCreated,
      skipped: skipped.slice(0, 300),
      failed: failed.slice(0, 300),
      pushFailed: pushFailed.slice(0, 300),
      warnings: warnings.slice(0, 300),
    };
  }
}