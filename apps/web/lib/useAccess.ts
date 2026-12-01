'use client';
import { useEffect, useState } from 'react';

// Company pages and the permission that opens each one.
// null = only the Company Owner can open it.
export const COMPANY_PAGE_PERMS: Record<string, string[] | null> = {
  '/company/employees': null,
  '/company/recruitment': null,
  '/company/email': null,
  '/company/leave': ['approve_leave', 'APPROVE_LEAVE'],
  '/company/leave-policy': null,
  '/company/leave-balance': null,
  '/company/attendance': ['VIEW_ATTENDANCE_REPORTS'],
  '/company/attendance-requests': null,
  '/company/payroll': ['MANAGE_PAYROLL'],
  '/company/organization': ['view_organization'],
  '/company/tickets': null,
  '/company/assets': null,
  '/company/inventory': ['view_inventory'],
  '/company/inventory-requests': null,
  '/company/service-requests': null,
  '/company/devices': ['view_devices'],
  '/company/troubleshooting': ['use_troubleshooting'],
  '/company/sla': null,
  '/company/maintenance': null,
  '/company/licenses': null,
  '/company/kb': ['view_kb'],
  '/company/reports': ['view_reports'],
  '/company/support': ['contact_support'],
  '/company/audit': ['view_audit_logs'],
  '/company/billing': ['view_billing'],
  '/company/isp/subscribers': ['customer_view', 'customer_manage'],
  '/company/isp/routers': ['mikrotik_view', 'mikrotik_manage'],
  '/company/isp/monitoring': ['olt_view', 'olt_manage', 'noc_dashboard_view'],
  '/company/isp/topology': ['olt_view', 'olt_manage'],
  '/company/isp/billing': ['billing_view', 'billing_manage'],
  '/company/isp/portal': ['customer_view', 'customer_manage'],
  '/company/settings': null,
};

export function canOpenCompanyPage(access: any, href: string): boolean {
  if (href === '/company') return true;
  if (!access) return false;
  if (access.isOwner || access.role === 'SUPER_ADMIN') return true;
  const need = COMPANY_PAGE_PERMS[href];
  if (!need) return false;
  const perms = access.permissions;
  if (perms === 'ALL') return true;
  return Array.isArray(perms) && need.some((k) => perms.includes(k));
}

export function isCompanyPathAllowed(access: any, path: string): boolean {
  if (!access) return true; // wait until the access info has loaded
  let best = '';
  Object.keys(COMPANY_PAGE_PERMS).forEach((h) => {
    if ((path === h || path.startsWith(h + '/')) && h.length > best.length) best = h;
  });
  if (!best) return true;
  return canOpenCompanyPage(access, best);
}

export function useAccess() {
  const [access, setAccess] = useState<any>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    fetch('/api/supervisors/me/access', { headers: { Authorization: 'Bearer ' + token } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d === 'object') setAccess(d);
        else setAccess({ isOwner: true, role: 'UNKNOWN', permissions: 'ALL', isSupervisor: false, canApproveLeave: false, fallback: true });
      })
      .catch(() => {
        // if the access info cannot be loaded, behave like before (the server still enforces its own rules)
        setAccess({ isOwner: true, role: 'UNKNOWN', permissions: 'ALL', isSupervisor: false, canApproveLeave: false, fallback: true });
      });
  }, []);

  return { access };
}