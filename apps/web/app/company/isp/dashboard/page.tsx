'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../../components/hrApi';

export default function IspDashboardPage() {
  const [summary, setSummary] = useState<any>(null);
  const [live, setLive] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, l] = await Promise.all([
          api('/isp/subscribers/summary'),
          api('/isp/subscribers/live-stats'),
        ]);
        if (cancelled) return;
        setSummary(s);
        setLive(l);
        setError('');
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Failed to load the ISP dashboard');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [tick]);

  useEffect(() => {
    const iv = setInterval(() => { if (!document.hidden) setTick((n) => n + 1); }, 30000);
    return () => clearInterval(iv);
  }, []);

  const card = 'bg-slate-800 border border-slate-700 rounded-xl p-4';
  const byStatus = (summary && summary.byStatus) || {};
  const totals = live ? live.totals : null;

  return (
    <div className="p-4 md:p-8 bg-slate-900 text-white">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">ISP Dashboard</h2>
          <p className="text-slate-400 text-sm mt-1">Subscribers and live MikroTik status (refreshes every 30 seconds)</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTick((n) => n + 1)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold text-sm">Refresh</button>
          <a href="/company?office=1" className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold text-sm">Office Dashboard</a>
        </div>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

      {loading ? <p className="text-slate-400">Loading...</p> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <div className={card}>
              <p className="text-xs text-slate-400">Total Users (database)</p>
              <p className="text-3xl font-bold">{summary ? summary.total : '-'}</p>
            </div>
            <div className={card}>
              <p className="text-xs text-slate-400">Active Users (status ACTIVE)</p>
              <p className="text-3xl font-bold text-green-400">{byStatus.ACTIVE || 0}</p>
            </div>
            <div className={card}>
              <p className="text-xs text-slate-400">Online PPPoE (PPP Active)</p>
              <p className="text-3xl font-bold text-blue-400">{totals ? totals.active : '-'}</p>
              <p className="text-xs text-slate-500 mt-1">PPP Secret total: {totals ? totals.total : '-'}</p>
            </div>
            <div className={card}>
              <p className="text-xs text-slate-400">MikroTik Status</p>
              <p className="text-3xl font-bold">
                <span className="text-green-400">{totals ? totals.routersOnline : 0}</span>
                <span className="text-slate-500"> / {totals ? totals.routers : 0}</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">routers online</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            {['SUSPENDED', 'EXPIRED', 'PENDING'].map((k) => (
              <div key={k} className={card}>
                <p className="text-xs text-slate-400">{k}</p>
                <p className="text-2xl font-bold">{byStatus[k] || 0}</p>
              </div>
            ))}
            <div className={card}>
              <p className="text-xs text-slate-400">MikroTik push failed</p>
              <p className={'text-2xl font-bold ' + (summary && summary.pushFailed > 0 ? 'text-red-400' : '')}>{summary ? summary.pushFailed : 0}</p>
            </div>
          </div>

          <h3 className="text-lg font-semibold mb-3">MikroTik Routers</h3>
          {!live || live.routers.length === 0 ? (
            <p className="text-slate-400 text-sm">No routers yet. Add one from the MikroTik Routers page.</p>
          ) : (
            <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto mb-6">
              <table className="w-full text-left">
                <thead className="bg-slate-700">
                  <tr>
                    <th className="px-4 py-3">Router</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Total (PPP Secret)</th>
                    <th className="px-4 py-3">Online (PPP Active)</th>
                    <th className="px-4 py-3">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {live.routers.map((r: any) => (
                    <tr key={r.routerId} className="border-t border-slate-700">
                      <td className="px-4 py-3 text-sm font-medium">{r.name}{r.simulation ? <span className="ml-2 text-xs text-purple-300">(simulation)</span> : null}</td>
                      <td className="px-4 py-3">
                        <span className={'px-2 py-1 rounded text-xs font-semibold ' + (r.online ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400')}>{r.online ? 'ONLINE' : 'OFFLINE'}</span>
                      </td>
                      <td className="px-4 py-3 text-sm">{r.online ? r.total : '-'}</td>
                      <td className="px-4 py-3 text-sm text-green-400">{r.online ? r.active : '-'}</td>
                      <td className="px-4 py-3 text-xs text-slate-400 break-words max-w-md">{r.online ? '' : r.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <a href="/company/isp/subscribers" className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold">Subscribers &amp; Packages</a>
            <a href="/company/isp/routers" className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold">MikroTik Routers</a>
            <a href="/company/isp/monitoring" className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold">Router &amp; OLT Monitoring</a>
            <a href="/company/isp/billing" className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold">ISP Billing</a>
          </div>
        </>
      )}
    </div>
  );
}