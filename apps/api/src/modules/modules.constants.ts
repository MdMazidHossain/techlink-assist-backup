// The modules a company can use. Keep this list in sync with apps/web/lib/modules.ts
export const HR_MODULES: string[] = ['HR', 'EMPLOYEES', 'ATTENDANCE', 'PAYROLL', 'ATS', 'EMAIL'];

export const IT_MODULES: string[] = [
  'TICKETS',
  'LIVE_CHAT',
  'ASSETS',
  'INVENTORY',
  'DEVICES',
  'TROUBLESHOOTING',
  'SLA',
  'MAINTENANCE',
  'LICENSES',
];

export const CONTENT_MODULES: string[] = ['KB', 'REPORTS', 'AUDIT'];

export const OFFICE_MODULES: string[] = [...HR_MODULES, ...IT_MODULES, ...CONTENT_MODULES];

export const ISP_MODULES: string[] = [
  'ISP_SUBSCRIBERS',
  'ISP_MIKROTIK',
  'ISP_MONITORING',
  'ISP_TOPOLOGY',
  'ISP_BILLING',
  'ISP_PORTAL',
];

export const ALL_MODULES: string[] = [...OFFICE_MODULES, ...ISP_MODULES];

// Modules added later. Companies that were saved before these existed get them added once (see ModulesService).
export const NEW_MODULES: string[] = [
  'EMPLOYEES', 'EMAIL', 'ASSETS', 'DEVICES', 'TROUBLESHOOTING', 'SLA', 'MAINTENANCE', 'LICENSES', 'KB', 'REPORTS', 'AUDIT',
];

export const PLAN_TYPES: string[] = ['CORPORATE_OFFICE', 'ISP_NETWORK_PRO', 'CUSTOM'];

export const PRESET_MODULES: Record<string, string[]> = {
  CORPORATE_OFFICE: OFFICE_MODULES,
  ISP_NETWORK_PRO: [...OFFICE_MODULES.filter((m) => m !== 'ATS'), ...ISP_MODULES],
};

// First part of the API address -> the module it belongs to.
// Routes that are not listed here are never blocked.
export const ROUTE_MODULES: Record<string, string> = {
  attendance: 'ATTENDANCE',
  'attendance-request': 'ATTENDANCE',
  'attendance-requests': 'ATTENDANCE',
  payroll: 'PAYROLL',
  tickets: 'TICKETS',
  chat: 'LIVE_CHAT',
  inventory: 'INVENTORY',
  'inventory-requests': 'INVENTORY',
};

export function normalizeModules(v: any): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  v.forEach((x: any) => {
    const s = String(x);
    if (ALL_MODULES.indexOf(s) !== -1 && out.indexOf(s) === -1) out.push(s);
  });
  return out;
}

// A company that has no saved list (all older companies) gets the default for its plan type.
export function resolveModules(planType: any, enabled: any): string[] {
  if (Array.isArray(enabled)) return normalizeModules(enabled);
  const preset = PRESET_MODULES[String(planType || '')];
  return (preset || OFFICE_MODULES).slice();
}