'use client';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import NotificationBell from './NotificationBell';
import { useLang } from '../lib/i18n';
import { useAccess, canOpenCompanyPage } from '../lib/useAccess';
import { useModules, moduleForPath } from '../lib/useModules';

const LINKS = [
  { href: '/company', icon: '📊', key: 'nav.dashboard' },
  { href: '/company/employees', icon: '👥', key: 'nav.employees' },
  { href: '/company/recruitment', icon: '💼', key: 'nav.recruitment', label: 'Careers & Recruitment' },
  { href: '/company/email', icon: '📧', key: 'nav.emailCampaigns' },
  { href: '/company/leave', icon: '🏖️', key: 'nav.leaveApprovals' },
  { href: '/company/leave-policy', icon: '📋', key: 'nav.leavePolicy' },
  { href: '/company/leave-balance', icon: '📊', key: 'nav.leaveBalance' },
  { href: '/company/attendance', icon: '⏰', key: 'nav.attendance' },
  { href: '/company/attendance-requests', icon: '\u{1F4DD}', key: 'nav.attendanceRequests', label: 'Attendance Requests' },
  { href: '/company/payroll', icon: '💵', key: 'nav.payroll' },
  { href: '/company/organization', icon: '🏢', key: 'nav.organization' },
  { href: '/company/tickets', icon: '🎫', key: 'nav.tickets' },
  { href: '/company/assets', icon: '💻', key: 'nav.assets' },
  { href: '/company/inventory', icon: '📦', key: 'nav.inventory' },
  { href: '/company/inventory-requests', icon: '📥', key: 'nav.inventoryRequests' },
  { href: '/company/service-requests', icon: '🛍️', key: 'nav.serviceRequests' },
  { href: '/company/devices', icon: '🖥️', key: 'nav.devices' },
  { href: '/company/troubleshooting', icon: '🔧', key: 'nav.troubleshooting' },
  { href: '/company/sla', icon: '⏱️', key: 'nav.sla' },
  { href: '/company/maintenance', icon: '🔧', key: 'nav.maintenance' },
  { href: '/company/licenses', icon: '📝', key: 'nav.licenses' },
  { href: '/company/kb', icon: '📚', key: 'nav.knowledgeBase' },
  { href: '/company/reports', icon: '📈', key: 'nav.reports' },
  { href: '/company/support', icon: '🎫', key: 'nav.helpSupport' },
  { href: '/company/audit', icon: '📜', key: 'nav.auditLogs' },
  { href: '/company/settings', icon: '⚙️', key: 'nav.settings' },
];

const ISP_LINKS = [
  { href: '/company/isp/dashboard', icon: '\u{1F4CA}', label: 'ISP Dashboard', module: 'ISP_SUBSCRIBERS' },
  { href: '/company/isp/subscribers', icon: '\u{1F465}', label: 'Subscribers & Packages', module: 'ISP_SUBSCRIBERS' },
  { href: '/company/isp/routers', icon: '\u{1F4E1}', label: 'MikroTik Routers', module: 'ISP_MIKROTIK' },
  { href: '/company/isp/monitoring', icon: '\u{1F4C8}', label: 'Router & OLT Monitoring', module: 'ISP_MONITORING' },
  { href: '/company/isp/topology', icon: '\u{1F9F5}', label: 'Fiber & POP Topology', module: 'ISP_TOPOLOGY' },
  { href: '/company/isp/billing', icon: '\u{1F4B3}', label: 'ISP Billing', module: 'ISP_BILLING' },
  { href: '/company/isp/portal', icon: '\u{1F310}', label: 'Customer Portal', module: 'ISP_PORTAL' },
];

function Brand() {
  return (
    <span className="text-xl font-extrabold tracking-tight text-white">
      Tech<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">Link</span> Assist
    </span>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { t } = useLang();
  const { access } = useAccess();
  const { modules, has } = useModules();
  const moduleOk = (href: string) => { const m = moduleForPath(href); return !m || has(m); };

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  const logout = () => {
    ['token', 'userRole', 'userEmail'].forEach((k) => localStorage.removeItem(k));
    window.location.href = '/login';
  };

  return (
    <>
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-slate-800 border-b border-slate-700 p-4 flex justify-between items-center">
        <button onClick={() => setIsOpen(!isOpen)} className="text-white text-2xl">
          {isOpen ? '✕' : '☰'}
        </button>
        <Brand />
        <NotificationBell />
      </div>

      {isOpen && <div onClick={() => setIsOpen(false)} className="lg:hidden fixed inset-0 bg-black/50 z-40" />}

      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-slate-800 border-r border-slate-700 flex flex-col h-screen transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-4 border-b border-slate-700 flex justify-between items-center">
          <Brand />
          <NotificationBell />
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {LINKS.filter((l) => canOpenCompanyPage(access, l.href) && moduleOk(l.href)).map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`block px-3 py-2 rounded-lg text-sm transition-colors ${
                pathname === link.href ? 'bg-blue-600 font-medium text-white' : 'hover:bg-slate-700 text-slate-300'
              }`}
            >
              {link.icon} {(link as any).label ? (link as any).label : t(link.key)}
            </a>
          ))}
          {access && access.isSupervisor && (
            <a
              href="/employee/supervisor-approvals"
              className="block px-3 py-2 rounded-lg text-sm transition-colors hover:bg-slate-700 text-slate-300"
            >
              {'\u2705'} Supervisor Approvals
            </a>
          )}
          {(() => {
            // shown only when the company has the module AND the user is allowed to open company pages
            const visible = modules ? ISP_LINKS.filter((l) => modules.indexOf(l.module) !== -1 && canOpenCompanyPage(access, l.href)) : [];
            if (visible.length === 0) return null;
            return (
              <>
                <p className="px-3 pt-4 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">ISP &amp; Network</p>
                {visible.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    className={`block px-3 py-2 rounded-lg text-sm transition-colors ${
                      pathname === link.href ? 'bg-blue-600 font-medium text-white' : 'hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {link.icon} {link.label}
                  </a>
                ))}
              </>
            );
          })()}
        </nav>

        <div className="p-4 border-t border-slate-700">
          <button onClick={logout} className="w-full px-4 py-2 bg-red-600 hover:bg-red-500 rounded-lg text-sm font-semibold">
            {t('common.logout')}
          </button>
        </div>
      </aside>
    </>
  );
}