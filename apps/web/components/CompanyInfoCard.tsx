'use client';
import { useEffect, useState } from 'react';
import { api, loadBlobUrl } from './hrApi';
import { useLang } from '../lib/i18n';

export default function CompanyInfoCard() {
  const { t } = useLang();
  const [info, setInfo] = useState<any>(null);
  const [logo, setLogo] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const d = await api('/company/info');
        setInfo(d);
        if (d.hasLogo) setLogo(await loadBlobUrl('/company/logo?t=' + Date.now()));
      } catch (e) { /* ignore */ }
    })();
  }, []);

  if (!info) return null;

  const rows = [
    { icon: '📧', label: t('support.email'), value: info.contactEmail || info.defaultEmail },
    { icon: '📞', label: t('support.phone'), value: info.contactPhone },
    { icon: '📍', label: t('support.address'), value: info.address },
  ];

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 mb-6">
      <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
        <div className="flex items-center gap-3">
          {logo ? (
            <img src={logo} alt="Logo" className="w-12 h-12 rounded-lg object-contain bg-slate-900 border border-slate-700 p-1" />
          ) : (
            <div className="w-12 h-12 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-2xl">🏢</div>
          )}
          <div>
            <p className="text-xs text-slate-400">{t('support.companyProfile')}</p>
            <p className="text-lg font-bold">{info.name}</p>
          </div>
        </div>
        <a href="/company/settings?tab=general" className="text-sm text-blue-400 hover:text-blue-300">{t('support.editInSettings')} →</a>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {rows.map((r) => (
          <div key={r.label} className="bg-slate-900 rounded-lg p-3">
            <p className="text-xs text-slate-400">{r.icon} {r.label}</p>
            <p className={`text-sm mt-1 break-words ${r.value ? 'text-white' : 'text-slate-500'}`}>{r.value || t('common.notSet')}</p>
          </div>
        ))}
      </div>
    </div>
  );
}