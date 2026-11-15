'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import NotificationBell from '../../components/NotificationBell';

const LINKS = [
  { href: '/superadmin', icon: '\u{1F4CA}', label: 'Platform Dashboard' },
  { href: '/superadmin/tenants', icon: '\u{1F3E2}', label: 'Companies' },
  { href: '/superadmin/plans', icon: '\u{1F4B3}', label: 'Subscription Plans' },
  { href: '/superadmin/users', icon: '\u{1F465}', label: 'All Users' },
  { href: '/superadmin/revenue', icon: '\u{1F4B0}', label: 'Revenue' },
  { href: '/superadmin/support', icon: '\u{1F3AB}', label: 'Support Tickets' },
  { href: '/superadmin/settings', icon: '\u2699\uFE0F', label: 'Platform Settings' },
];

function Brand() {
  return (
    <span className="text-lg font-bold bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">TechLink Assist</span>
  );
}

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('userRole');
    if (!token || role !== 'SUPER_ADMIN') {
      window.location.href = '/login';
      return;
    }
    setIsOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="fixed top-0 right-0 left-0 lg:left-64 z-30 h-16 bg-slate-800 border-b border-slate-700 px-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => setIsOpen(!isOpen)} className="lg:hidden text-white text-2xl" aria-label="Menu">{isOpen ? '\u2715' : '\u2630'}</button>
          <span className="lg:hidden"><Brand /></span>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell />
        </div>
      </header>

      {isOpen && <div onClick={() => setIsOpen(false)} className="lg:hidden fixed inset-0 bg-black/50 z-40" />}

      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-800 border-r border-slate-700 flex flex-col h-screen transform transition-transform duration-300 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-4 border-b border-slate-700">
          <h1 className="text-xl font-bold bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">TechLink Assist</h1>
          <p className="text-xs text-yellow-400 mt-1">{'\u{1F451}'} Platform Owner</p>
        </div>
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`block px-3 py-2 rounded-lg text-sm transition-colors ${pathname === link.href ? 'bg-yellow-600 font-medium text-white' : 'hover:bg-slate-700 text-slate-300'}`}
            >
              {link.icon} {link.label}
            </Link>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-700">
          <button onClick={() => { localStorage.clear(); window.location.href = '/login'; }} className="w-full px-4 py-2 bg-red-600 hover:bg-red-500 rounded-lg text-sm font-semibold">Logout</button>
        </div>
      </aside>

      <main className="lg:ml-64 pt-16 min-w-0">
        {children}
      </main>
    </div>
  );
}