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

export const MODULE_GROUPS: { title: string; modules: string[] }[] = [
  { title: 'HR & Admin', modules: HR_MODULES },
  { title: 'IT & Support', modules: IT_MODULES },
  { title: 'Content & Reports', modules: CONTENT_MODULES },
  { title: 'ISP & Network', modules: ISP_MODULES },
];

export const MODULE_LABELS: Record<string, string> = {
  HR: 'Leave Approvals (HR & Leave)',
  EMPLOYEES: 'Employees',
  ATTENDANCE: 'GPS Attendance',
  PAYROLL: 'Payroll',
  ATS: 'Recruitment (ATS)',
  EMAIL: 'Email Campaigns',
  TICKETS: 'Tickets',
  LIVE_CHAT: 'Live Chat',
  ASSETS: 'Assets',
  INVENTORY: 'Inventory',
  DEVICES: 'Devices',
  TROUBLESHOOTING: 'Troubleshooting',
  SLA: 'SLA',
  MAINTENANCE: 'Maintenance',
  LICENSES: 'Licenses',
  KB: 'Knowledge Base',
  REPORTS: 'Reports',
  AUDIT: 'Audit Logs',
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