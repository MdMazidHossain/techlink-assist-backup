'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api, loadBlobUrl } from './hrApi';
import { useLang } from '../lib/i18n';

export default function AvatarMenu({ base }: { base: string }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [me, setMe] = useState<any>(null);
  const [img, setImg] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const p = await api('/users/me/profile');
        if (!alive) return;
        setMe(p);
        setImg(p.hasImage ? await loadBlobUrl('/users/profile-image/' + p.id + '?t=' + Date.now()) : null);
      } catch (e) { /* ignore */ }
    };
    load();
    window.addEventListener('profile-updated', load);
    return () => { alive = false; window.removeEventListener('profile-updated', load); };
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const initials = me ? ((me.firstName || '?')[0] + ((me.lastName || '')[0] || '')).toUpperCase() : '?';
  const logout = () => {
    ['token', 'userRole', 'userEmail'].forEach((k) => localStorage.removeItem(k));
    window.location.href = '/login';
  };
  const item = 'block w-full text-left px-4 py-2 text-sm text-slate-200 hover:bg-slate-700';

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="flex items-center rounded-full focus:outline-none" aria-label="Account menu">
        {img ? (
          <img src={img} alt="Profile" className="w-9 h-9 rounded-full object-cover border-2 border-slate-600" />
        ) : (
          <div className="w-9 h-9 rounded-full bg-slate-700 border-2 border-slate-600 flex items-center justify-center text-sm font-bold text-slate-200">{initials}</div>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-60 bg-slate-800 border border-slate-700 rounded-lg shadow-2xl overflow-hidden z-50">
          <div className="px-4 py-3 border-b border-slate-700">
            <p className="text-sm font-semibold truncate">{me ? me.firstName + ' ' + me.lastName : ''}</p>
            <p className="text-xs text-slate-400 truncate">{me ? me.email : ''}</p>
          </div>
          <Link href={base + '/profile'} onClick={() => setOpen(false)} className={item}>👤 {t('profile.title')}</Link>
          <Link href={base + '/settings'} onClick={() => setOpen(false)} className={item}>⚙️ {t('nav.settings')}</Link>
          <button onClick={logout} className={item + ' border-t border-slate-700 text-red-400'}>🚪 {t('common.logout')}</button>
        </div>
      )}
    </div>
  );
}