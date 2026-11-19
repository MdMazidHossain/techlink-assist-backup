'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import NotificationBell from '../../components/NotificationBell';
import AvatarMenu from '../../components/AvatarMenu';
import { usePermissions } from '../../lib/usePermissions';
import { useLang } from '../../lib/i18n';
import { useModules, moduleForPath } from '../../lib/useModules';

const LINKS = [
  { href: '/technician', icon: '📊', key: 'nav.myDashboard', permission: null as string | null },
  { href: '/technician/tickets', icon: '🎫', key: 'nav.assignedTickets', permission: 'view_all_tickets' },
  { href: '/technician/all-tickets', icon: '📋', key: 'nav.allTickets', permission: 'view_all_tickets' },
  { href: '/technician/assets', icon: '💻', key: 'nav.assets', permission: 'view_all_assets' },
  { href: '/technician/inventory', icon: '📦', key: 'nav.inventory', permission: 'view_inventory' },
  { href: '/technician/employees', icon: '👥', key: 'nav.employees', permission: 'view_employees' },
  { href: '/technician/organization', icon: '🏢', key: 'nav.organization', permission: 'view_organization' },
  { href: '/technician/troubleshooting', icon: '🔧', key: 'nav.troubleshooting', permission: 'use_troubleshooting' },
  { href: '/technician/kb', icon: '📚', key: 'nav.knowledgeBase', permission: 'view_kb' },
  { href: '/technician/reports', icon: '📈', key: 'nav.reports', permission: 'view_reports' },
  { href: '/technician/devices', icon: '🖥️', key: 'nav.devices', permission: 'view_devices' },
  { href: '/technician/support', icon: '🎫', key: 'nav.platformSupport', permission: 'contact_support' },
];

function Brand() {
  return (
    <span className="text-xl font-extrabold tracking-tight text-white">
      Tech<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">Link</span> Assist
    </span>
  );
}

export default function TechnicianLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { loading, hasPermission, isAdmin } = usePermissions();
  const { t } = useLang();
  const { has } = useModules();

  const visibleLinks = LINKS.filter((link) => {
    const mod = moduleForPath(link.href);
    if (mod && !has(mod)) return false;
    if (link.permission === null) return true;
    if (isAdmin()) return true;
    return hasPermission(link.permission);
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    setIsOpen(false);
  }, [pathname]);

  if (loading) return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-400">{t('common.loading')}</div>;

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="fixed top-0 right-0 left-0 lg:left-64 z-30 h-16 bg-slate-800 border-b border-slate-700 px-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => setIsOpen(!isOpen)} className="lg:hidden text-white text-2xl">{isOpen ? '✕' : '☰'}</button>
          <span className="lg:hidden"><Brand /></span>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <AvatarMenu base="/technician" />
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
              {link.icon} {t(link.key)}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="lg:ml-64 pt-16">
        {children}
      </main>
    </div>
  );
}