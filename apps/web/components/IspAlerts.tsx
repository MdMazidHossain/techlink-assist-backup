'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

// Down alerts (open) and the alert log
export default function IspAlerts({ refresh }: any) {
  const [rows, setRows] = useState<any[]>([]);
  const [tab, setTab] = useState<'OPEN' | 'RESOLVED'>('OPEN');
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const r = await api('/isp/alerts?status=' + tab);
        if (!cancelled) { setRows(Array.isArray(r) ? r : []); setError(''); }
      } catch (e: any) { if (!cancelled) setError(e.message || 'Failed to load alerts'); }
    };
    load();
    const t = setInterval(load, 20000);
    return () => { cancelled = true; clearInterval(t); };
  }, [tab, tick, refresh]);

  const act = async (path: string, method: string, ask?: string) => {
    if (ask && !confirm(ask)) return;
    try { await api(path, { method }); setTick((x) => x + 1); } catch (e: any) { setError(e.message || 'Action failed'); }
  };
  const tabCls = (on: boolean) => 'px-3 py-1 rounded-lg text-xs font-semibold ' + (on ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600');

  return (
    <div className={'bg-slate-800 border rounded-xl p-4 mb-6 ' + (tab === 'OPEN' && rows.length > 0 ? 'border-red-500/70' : 'border-slate-700')}>
      <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
        <h3 className="text-lg font-bold">Down Alerts</h3>
        <div className="flex gap-2">
          <button onClick={() => setTab('OPEN')} className={tabCls(tab === 'OPEN')}>Open</button>
          <button onClick={() => setTab('RESOLVED')} className={tabCls(tab === 'RESOLVED')}>Log (resolved)</button>
          {tab === 'RESOLVED' && rows.length > 0 && <button onClick={() => act('/isp/alerts/clear-resolved', 'POST', 'Delete all resolved alerts?')} className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded-lg text-xs font-semibold">Clear log</button>}
        </div>
      </div>
      {error && <p className="text-sm text-red-400 mb-2">{error}</p>}
      {rows.length === 0 ? <p className="text-sm text-slate-400">{tab === 'OPEN' ? 'No open alerts.' : 'The log is empty.'}</p> : (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {rows.map((a) => (
            <div key={a.id} className="flex flex-wrap justify-between gap-2 bg-slate-900 border border-slate-700 rounded-lg p-3">
              <div className="text-sm">
                <p className={a.status === 'OPEN' ? 'text-red-300' : 'text-slate-300'}>{a.message}</p>
                <p className="text-xs text-slate-500">{a.kind} | {new Date(a.createdAt).toLocaleString()}{a.resolvedAt ? ' | resolved ' + new Date(a.resolvedAt).toLocaleString() : ''}</p>
              </div>
              <div className="flex gap-2 items-start">
                {a.status === 'OPEN' && <button onClick={() => act('/isp/alerts/' + a.id + '/resolve', 'POST')} className="px-2 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold">Resolve</button>}
                <button onClick={() => act('/isp/alerts/' + a.id, 'DELETE', 'Delete this alert?')} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
