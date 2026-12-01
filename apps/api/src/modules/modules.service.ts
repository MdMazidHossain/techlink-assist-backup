import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NEW_MODULES, resolveModules } from './modules.constants';

@Injectable()
export class ModulesService implements OnModuleInit {
  private cache = new Map<string, { at: number; planType: string; list: string[] }>();

  constructor(private prisma: PrismaService) {}

  // One-time upgrade: a company whose saved list has NONE of the newer modules was saved before they existed.
  // It could already use those pages, so they are added to its list and nothing disappears from its menu.
  async onModuleInit() {
    try {
      const rows: any[] = await (this.prisma as any).tenant.findMany({ select: { id: true, enabledModules: true } });
      let fixed = 0;
      for (const r of rows) {
        if (!Array.isArray(r.enabledModules)) continue;
        const list: string[] = r.enabledModules.map((x: any) => String(x));
        if (NEW_MODULES.some((m) => list.indexOf(m) !== -1)) continue;
        await (this.prisma as any).tenant.update({
          where: { id: r.id },
          data: { enabledModules: [...list, ...NEW_MODULES] },
        });
        fixed++;
      }
      if (fixed > 0) console.log('[modules] added the newer modules to ' + fixed + ' existing company(ies)');
    } catch (e: any) {
      console.error('[modules] upgrade of saved module lists failed:', e && e.message ? e.message : e);
    }
  }

  // Short cache so every request does not hit the database
  async forTenant(tenantId: string): Promise<{ planType: string; modules: string[] }> {
    const hit = this.cache.get(tenantId);
    if (hit && Date.now() - hit.at < 15000) return { planType: hit.planType, modules: hit.list };

    const t: any = await (this.prisma as any).tenant.findUnique({
      where: { id: tenantId },
      select: { planType: true, enabledModules: true },
    });
    const planType = t && t.planType ? String(t.planType) : 'CORPORATE_OFFICE';
    const list = resolveModules(planType, t ? t.enabledModules : null);
    this.cache.set(tenantId, { at: Date.now(), planType, list });
    return { planType, modules: list };
  }
}