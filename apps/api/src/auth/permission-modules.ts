// Which module a permission category needs. null = always shown.
// A permission is shown when the company has at least one of the listed modules.
export const CATEGORY_MODULES: Record<string, string[] | null> = {
  Tickets: ['TICKETS'],
  Assets: ['ASSETS'],
  Employees: ['EMPLOYEES'],
  Services: null,
  Leave: ['HR', 'EMPLOYEES', 'ATTENDANCE', 'PAYROLL'],
  Troubleshooting: ['TROUBLESHOOTING'],
  'Knowledge Base': ['KB'],
  Inventory: ['INVENTORY'],
  Email: ['EMAIL'],
  Reports: ['REPORTS'],
  Audit: ['AUDIT'],
  Organization: null,
  Support: null,
  Billing: null,
  Devices: ['DEVICES'],
  Attendance: ['ATTENDANCE'],
  Payroll: ['PAYROLL'],
  'ISP Network': ['ISP_MIKROTIK', 'ISP_MONITORING'],
  'ISP Billing': ['ISP_BILLING'],
  'ISP Customers': ['ISP_SUBSCRIBERS'],
  'ISP Dashboards': ['ISP_SUBSCRIBERS', 'ISP_MIKROTIK', 'ISP_MONITORING', 'ISP_BILLING', 'ISP_TOPOLOGY', 'ISP_PORTAL'],
};

export function permissionAllowed(category: string, enabledModules: string[]): boolean {
  const need = CATEGORY_MODULES[category];
  if (need === undefined || need === null) return true;
  return need.some((m) => enabledModules.indexOf(m) !== -1);
}