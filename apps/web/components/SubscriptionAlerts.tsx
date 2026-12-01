'use client';
import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

function fmtDate(v: any) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime()) ? '-' : d.toLocaleDateString();
}

function Box({ label, value, cls }: { label: string; value: any; cls: string }) {
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-lg p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={'text-2xl font-bold ' + cls}>{value}</p>
    </div>
  );
}

export default function SubscriptionAlerts() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let stopped = false;
    const load = () => {
      apiRequest('/superadmin/subscriptions')
        .then((d) => { if (!stopped) setData(d); })
        .catch(() => {});
    };
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => { stopped = true; clearInterval(iv); };
  }, []);

  if (!data) return null;

  const s = data.summary || {};
  const attention = (data.tenants || []).filter((t: any) => t.expiringSoon || t.state === 'EXPIRED').slice(0, 6);

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xl font-semibold">Subscription Tracker</h3>
        <a href="/superadmin/subscriptions" className="text-sm text-blue-400 hover:text-blue-300">Open full tracker</a>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Box label="Active" value={s.active || 0} cls="text-green-400" />
        <Box label="Expiring in 3 days" value={s.expiringSoon || 0} cls="text-yellow-400" />
        <Box label="Expired" value={s.expired || 0} cls="text-orange-400" />
        <Box label="Suspended" value={s.suspended || 0} cls="text-red-400" />
      </div>

      {attention.length === 0 ? (
        <p className="text-sm text-slate-400">No subscription needs attention right now.</p>
      ) : (
        <div className="space-y-2">
          {attention.map((t: any) => (
            <div key={t.id} className="flex flex-wrap justify-between items-center gap-2 bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-sm">
              <span className="font-semibold">{t.name}</span>
              <span className={t.state === 'EXPIRED' ? 'text-orange-400' : 'text-yellow-400'}>
                {t.state === 'EXPIRED' ? 'Expired on ' : 'Ends on '}{fmtDate(t.subscriptionEndsAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}