import { ALL_MODULES, presetModules } from './modules';

// The modules saved inside a subscription plan (plan.features). null = the plan has none saved.
export function planModules(plan: any): string[] | null {
  if (!plan) return null;
  const f = plan.features;
  const raw = Array.isArray(f) ? f : f && Array.isArray(f.modules) ? f.modules : null;
  if (!raw) return null;
  const list: string[] = raw.map((m: any) => String(m)).filter((m: string) => ALL_MODULES.indexOf(m) !== -1);
  return list.length > 0 ? list : null;
}

export function sameModules(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((m) => b.indexOf(m) !== -1);
}

// A list equal to a built-in preset keeps that plan type, anything else is Custom
export function planTypeFor(mods: string[]): string {
  const presets = ['CORPORATE_OFFICE', 'ISP_NETWORK_PRO'];
  for (const p of presets) {
    if (sameModules(mods, presetModules(p))) return p;
  }
  return 'CUSTOM';
}