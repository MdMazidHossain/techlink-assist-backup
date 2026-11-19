'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import NotificationBell from '../../components/NotificationBell';
import AvatarMenu from '../../components/AvatarMenu';
import { usePermissions } from '../../lib/usePermissions';
import { useLang } from '../../lib/i18n';
import { useModules, moduleForPath } from '../../lib/useModules';

type NavLink = { href: string; icon: string; key: string; permission: string | null; custom?: string };

const LINKS: NavLink[] = [
  { href: '/employee', icon: '\u{1F4CA}', key: 'nav.myDashboard', permission: null },
  { href: '/employee/tickets', icon: '\u{1F3AB}', key: 'nav.myTickets', permission: 'view_own_tickets' },
  { href: '/employee/new-ticket', icon: '\u2795', key: 'nav.newTicket', permission: 'create_ticket' },
  { href: '/employee/services', icon: '\u{1F6CD}\uFE0F', key: 'nav.itServices', permission: 'request_service' },
  { href: '/employee/my-requests', icon: '\u{1F4CB}', key: 'nav.myRequests', permission: 'request_service' },
  { href: '/employee/leave', icon: '\u{1F3D6}\uFE0F', key: 'nav.myLeave', permission: 'request_leave' },
  { href: '/employee/attendance', icon: '\u23F0', key: 'nav.attendance', permission: 'USE_ATTENDANCE|VIEW_ATTENDANCE_REPORTS' },
  { href: '/employee/payslip', icon: '\u{1F4B5}', key: 'nav.myPayslips', permission: 'VIEW_PAYSLIP|MANAGE_PAYROLL', custom: 'payslip' },
  { href: '/employee/my-assets', icon: '\u{1F4BB}', key: 'nav.myAssets', permission: 'view_own_assets' },
  { href: '/employee/troubleshooting', icon: '\u{1F527}', key: 'nav.troubleshooting', permission: 'use_troubleshooting' },
  { href: '/employee/kb', icon: '\u{1F4DA}', key: 'nav.knowledgeBase', permission: 'view_kb' },
  { href: '/employee/inventory', icon: '\u{1F4E6}', key: 'nav.inventory', permission: 'view_inventory' },
  { href: '/employee/organization', icon: '\u{1F3E2}', key: 'nav.organization', permission: 'view_organization' },
  { href: '/employee/support', icon: '\u{1F3AB}', key: 'nav.platformSupport', permission: 'contact_support' },
  { href: '/employee/reports', icon: '\u{1F4C8}', key: 'nav.reports', permission: 'view_reports' },
  { href: '/employee/audit', icon: '\u{1F4DC}', key: 'nav.auditLogs', permission: 'view_audit_logs' },
  { href: '/employee/billing', icon: '\u{1F4B3}', key: 'nav.billing', permission: 'view_billing' },
  { href: '/employee/devices', icon: '\u{1F5A5}\uFE0F', key: 'nav.devices', permission: 'view_devices' },
];

// shown only to people whose email is in the company's supervisor list
const SUP_LINK: NavLink = { href: '/employee/supervisor-approvals', icon: '\u2705', key: 'nav.supervisorApprovals', permission: null, custom: 'supervisor' };

// shown only to people who can decide leave (Company Owner or the approve_leave permission)
const HR_LINK: NavLink = { href: '/employee/leave-approvals', icon: '\u{1F3D6}\uFE0F', key: 'nav.leaveApprovals', permission: null, custom: 'hr' };

// pages that are not in the sidebar but still need a permission
const EXTRA_GUARDS: { href: string; permission: string }[] = [
  { href: '/employee/attendance-reports', permission: 'VIEW_ATTENDANCE_REPORTS' },
];

function Brand() {
  return (
    <span className="text-xl font-extrabold tracking-tight text-white">
      Tech<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">Link</span> Assist
    </span>
  );
}

export default function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const path = pathname || '';
  const [isOpen, setIsOpen] = useState(false);
  const { loading, permissions, hasPermission, isAdmin } = usePermissions();
  const { t } = useLang();
  const { has } = useModules();
  const [access, setAccess] = useState<any>(null);
  const isSupervisor = !!(access && access.isSupervisor);
  const canApproveLeave = !!(access && access.canApproveLeave);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    fetch('/api/supervisors/me/access', { headers: { Authorization: 'Bearer ' + token } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d && typeof d === 'object') setAccess(d); })
      .catch(() => {});
  }, []);

  const canSee = (link: NavLink): boolean => {
    const mod = moduleForPath(link.href);
    if (mod && !has(mod)) return false;
    if (link.permission === null) return true;
    if (isAdmin()) return true;
    if (link.custom === 'payslip') {
      return hasPermission('MANAGE_PAYROLL') || (hasPermission('VIEW_PAYSLIP') && !!(permissions && permissions.canViewPayslip));
    }
    return link.permission.split('|').some((p: string) => hasPermission(p));
  };

  const visibleLinks = [...LINKS.filter(canSee), ...(canApproveLeave ? [HR_LINK] : []), ...(isSupervisor ? [SUP_LINK] : [])];

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    setIsOpen(false);
  }, [pathname]);

  if (loading) return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-400">{t('common.loading')}</div>;

  // page level guard: a hidden link must not be reachable by typing the address
  let blocked = false;
  const match = LINKS
    .filter((l) => l.href !== '/employee' && (path === l.href || path.startsWith(l.href + '/')))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (match && !canSee(match)) blocked = true;
  const extra = EXTRA_GUARDS.find((g) => path === g.href || path.startsWith(g.href + '/'));
  if (extra && !isAdmin() && !hasPermission(extra.permission)) blocked = true;
  if (access && path.startsWith('/employee/leave-approvals') && !access.canApproveLeave) blocked = true;
  if (access && path.startsWith('/employee/supervisor-approvals') && !access.isSupervisor) blocked = true;

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="fixed top-0 right-0 left-0 lg:left-64 z-30 h-16 bg-slate-800 border-b border-slate-700 px-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => setIsOpen(!isOpen)} className="lg:hidden text-white text-2xl">{isOpen ? '\u2715' : '\u2630'}</button>
          <span className="lg:hidden"><Brand /></span>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <AvatarMenu base="/employee" />
        </div>
      </header>

      {isOpen && <div onClick={() => setIsOpen(false)} className="lg:hidden fixed inset-0 bg-black/50 z-40" />}

      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-800 border-r border-slate-700 flex flex-col h-screen transform transition-transform duration-300 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="h-16 px-4 border-b border-slate-700 flex items-center">
          <Brand />
        </div>
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {visibleLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`block px-3 py-2 rounded-lg text-sm transition-colors ${
                pathname === link.href ? 'bg-blue-600 font-medium text-white' : 'hover:bg-slate-700 text-slate-300'
              }`}
            >
              {link.icon} {link.custom === 'supervisor' ? 'Supervisor Approvals' : link.custom === 'hr' ? 'Leave Approvals (HR)' : t(link.key)}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="lg:ml-64 pt-16">
        {blocked ? (
          <div className="p-4 md:p-8">
            <div className="max-w-xl mx-auto mt-10 bg-slate-800 border border-slate-700 rounded-2xl p-8 text-center">
              <div className="text-5xl mb-3">{'\u{1F512}'}</div>
              <h2 className="text-xl font-bold mb-2">Access restricted</h2>
              <p className="text-slate-400 text-sm mb-5">
                You do not have permission to open this page. Please ask your Company Admin to enable it for you.
              </p>
              <Link href="/employee" className="inline-block px-5 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold">
                Back to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}