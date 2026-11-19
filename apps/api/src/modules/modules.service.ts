import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveModules } from './modules.constants';

@Injectable()
export class ModulesService {
  private cache = new Map<string, { at: number; planType: string; list: string[] }>();

  constructor(private prisma: PrismaService) {}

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
