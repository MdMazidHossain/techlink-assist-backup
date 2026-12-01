'use client';
import { useEffect, useState } from 'react';

// First part of a page address (after /company, /employee or /technician) -> module
const SEGMENT_MODULE: Record<string, string> = {
  leave: 'HR',
  'leave-policy': 'HR',
  'leave-balance': 'HR',
  'leave-approvals': 'HR',
  recruitment: 'ATS',
  attendance: 'ATTENDANCE',
  'attendance-requests': 'ATTENDANCE',
  'attendance-reports': 'ATTENDANCE',
  payroll: 'PAYROLL',
  payslip: 'PAYROLL',
  tickets: 'TICKETS',
  'all-tickets': 'TICKETS',
  'new-ticket': 'TICKETS',
  inventory: 'INVENTORY',
  'inventory-requests': 'INVENTORY',
  employees: 'EMPLOYEES',
  email: 'EMAIL',
  assets: 'ASSETS',
  'my-assets': 'ASSETS',
  devices: 'DEVICES',
  troubleshooting: 'TROUBLESHOOTING',
  sla: 'SLA',
  maintenance: 'MAINTENANCE',
  licenses: 'LICENSES',
  kb: 'KB',
  reports: 'REPORTS',
  audit: 'AUDIT',
};

const ISP_SEGMENT: Record<string, string> = {
  subscribers: 'ISP_SUBSCRIBERS',
  packages: 'ISP_SUBSCRIBERS',
  routers: 'ISP_MIKROTIK',
  monitoring: 'ISP_MONITORING',
  topology: 'ISP_TOPOLOGY',
  billing: 'ISP_BILLING',
  portal: 'ISP_PORTAL',
};

export function moduleForPath(path: string): string | null {
  const parts = String(path || '').split('/');
  const seg = parts[2] || '';
  if (seg === 'isp') return ISP_SEGMENT[parts[3] || ''] || null;
  return SEGMENT_MODULE[seg] || null;
}

let cached: string[] | null = null;

export function useModules() {
  const [modules, setModules] = useState<string[] | null>(cached);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    let stopped = false;
    const load = () => {
      fetch('/api/modules/me', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (stopped || !d || !Array.isArray(d.modules)) return;
          cached = d.modules;
          setModules(d.modules);
        })
        .catch(() => {});
    };
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => { stopped = true; clearInterval(iv); };
  }, []);

  // While the list is loading (or cannot be loaded) nothing is hidden; the server still enforces it.
  const has = (name: string): boolean => (modules === null ? true : modules.indexOf(name) !== -1);

  return { modules, has };
}
