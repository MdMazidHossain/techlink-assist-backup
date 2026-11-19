'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Sidebar from '../../components/Sidebar';
import { useAccess, isCompanyPathAllowed } from '../../lib/useAccess';
import { useModules, moduleForPath } from '../../lib/useModules';

export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const { access } = useAccess();
  const { has } = useModules();
  const mod = moduleForPath(pathname);
  const blocked = !isCompanyPathAllowed(access, pathname) || (!!mod && !has(mod));

  return (
    <div className="min-h-screen bg-slate-900 text-white flex">
      <Sidebar />
      <main className="flex-1 min-w-0 pt-16 lg:pt-0">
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