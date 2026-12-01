'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Sidebar from '../../components/Sidebar';
import { useAccess, isCompanyPathAllowed } from '../../lib/useAccess';
import { useModules, moduleForPath } from '../../lib/useModules';

export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const { access } = useAccess();
  const { has, modules } = useModules();
  const mod = moduleForPath(pathname);
  const blocked = !isCompanyPathAllowed(access, pathname) || (!!mod && !has(mod));
  const [impTenant, setImpTenant] = useState('');

  useEffect(() => {
    try {
      const name = localStorage.getItem('impersonating');
      const saved = localStorage.getItem('superAdminToken');
      setImpTenant(name && saved ? name : '');
    } catch (e) {
      setImpTenant('');
    }
  }, [pathname]);

  // Companies with the ISP module open the ISP dashboard first. Office dashboard: /company?office=1
  useEffect(() => {
    if (pathname === '/company' && modules && modules.indexOf('ISP_SUBSCRIBERS') !== -1 && window.location.search.indexOf('office=1') === -1) {
      window.location.replace('/company/isp/dashboard');
    }
  }, [pathname, modules]);

  const exitImpersonation = () => {
    const saved = localStorage.getItem('superAdminToken');
    if (!saved) { window.location.href = '/login'; return; }
    localStorage.setItem('token', saved);
    localStorage.setItem('userRole', 'SUPER_ADMIN');
    localStorage.setItem('userEmail', localStorage.getItem('superAdminEmail') || '');
    localStorage.removeItem('superAdminToken');
    localStorage.removeItem('superAdminEmail');
    localStorage.removeItem('impersonating');
    window.location.href = '/superadmin/tenants';
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex">
      <Sidebar />
      <main className="flex-1 min-w-0 pt-16 lg:pt-0">
        {impTenant && (
          <div className="sticky top-16 lg:top-0 z-30 bg-yellow-600 text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              Support mode: you are logged in as the Company Admin of <b>{impTenant}</b>. This session is recorded in the Audit Log.
            </span>
            <button onClick={exitImpersonation} className="px-3 py-1 bg-slate-900 hover:bg-slate-800 rounded text-xs font-semibold text-white">
              Return to Super Admin
            </button>
          </div>
        )}
        {blocked ? (
          <div className="p-4 md:p-8">
            <div className="max-w-xl mx-auto mt-10 bg-slate-800 border border-slate-700 rounded-2xl p-8 text-center">
              <div className="text-5xl mb-3">{'\u{1F512}'}</div>
              <h2 className="text-xl font-bold mb-2 text-white">Access restricted</h2>
              <p className="text-slate-400 text-sm mb-5">
                You do not have permission to open this page. Please ask the Company Owner to enable it for you.
              </p>
              <Link href="/company" className="inline-block px-5 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold text-white">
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