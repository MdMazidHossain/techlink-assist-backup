'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  const links = [
    { href: '/superadmin', label: '📊 Platform Dashboard' },
    { href: '/superadmin/tenants', label: '🏢 Companies' },
    { href: '/superadmin/plans', label: '💳 Subscription Plans' },
    { href: '/superadmin/users', label: '👥 All Users' },
    { href: '/superadmin/revenue', label: '💰 Revenue' },
    { href: '/superadmin/support', label: '🎫 Support Tickets' },
    { href: '/superadmin/settings', label: '⚙️ Platform Settings' },
  ];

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
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-slate-800 border-b border-slate-700 p-4 flex justify-between items-center">
        <button onClick={() => setIsOpen(!isOpen)} className="text-white text-2xl">{isOpen ? '✕' : '☰'}</button>
        <h1 className="text-lg font-bold bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">TechLink Assist</h1>
        <div className="w-8"></div>
      </div>

      {isOpen && <div onClick={() => setIsOpen(false)} className="lg:hidden fixed inset-0 bg-black/50 z-40" />}

      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-800 border-r border-slate-700 flex flex-col h-screen transform transition-transform duration-300 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-4 border-b border-slate-700">
          <h1 className="text-xl font-bold bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">TechLink Assist</h1>
          <p className="text-xs text-yellow-400 mt-1">👑 Platform Owner</p>
        </div>
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className={`block px-3 py-2 rounded-lg text-sm transition-colors ${pathname === link.href ? 'bg-yellow-600 font-medium text-white' : 'hover:bg-slate-700 text-slate-300'}`}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-700">
          <button onClick={() => { localStorage.clear(); window.location.href = '/login'; }} className="w-full px-4 py-2 bg-red-600 hover:bg-red-500 rounded-lg text-sm font-semibold">Logout</button>
        </div>
      </aside>

      <main className="lg:ml-64 pt-16 lg:pt-0">
        {children}
      </main>
    </div>
  );
}

