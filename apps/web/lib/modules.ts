export const OFFICE_MODULES: string[] = ['HR', 'ATTENDANCE', 'PAYROLL', 'TICKETS', 'LIVE_CHAT', 'INVENTORY', 'ATS'];

export const ISP_MODULES: string[] = [
  'ISP_SUBSCRIBERS',
  'ISP_MIKROTIK',
  'ISP_MONITORING',
  'ISP_TOPOLOGY',
  'ISP_BILLING',
  'ISP_PORTAL',
];

export const ALL_MODULES: string[] = [...OFFICE_MODULES, ...ISP_MODULES];

export const MODULE_LABELS: Record<string, string> = {
  HR: 'HR & Leave',
  ATTENDANCE: 'GPS Attendance',
  PAYROLL: 'Payroll',
  TICKETS: 'Tickets',
  LIVE_CHAT: 'Live Chat',
  INVENTORY: 'Inventory',
  ATS: 'Recruitment (ATS)',
  ISP_SUBSCRIBERS: 'Subscribers & Packages',
  ISP_MIKROTIK: 'MikroTik Routers',
  ISP_MONITORING: 'Router & OLT Monitoring',
  ISP_TOPOLOGY: 'Fiber & POP Topology',
  ISP_BILLING: 'ISP Billing',
  ISP_PORTAL: 'Customer Portal',
};

export const PLAN_LABELS: Record<string, string> = {
  CORPORATE_OFFICE: 'Corporate Office Plan (Default)',
  ISP_NETWORK_PRO: 'ISP & Network Pro Plan',
  CUSTOM: 'Custom Plan',
};

export function presetModules(planType: string): string[] {
  if (planType === 'ISP_NETWORK_PRO') return [...OFFICE_MODULES.filter((m) => m !== 'ATS'), ...ISP_MODULES];
  return OFFICE_MODULES.slice();
}

// A company with no saved list (older companies) gets the default for its plan type
export function resolveModules(planType: any, enabled: any): string[] {
  if (Array.isArray(enabled)) return enabled.filter((m: any) => ALL_MODULES.indexOf(String(m)) !== -1).map((m: any) => String(m));
  return presetModules(String(planType || 'CORPORATE_OFFICE'));
}
