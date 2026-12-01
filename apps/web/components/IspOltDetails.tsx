'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

function fmt(v: any) {
  if (!v) return 'never';
  const d = new Date(v);
  return isNaN(d.getTime()) ? 'never' : d.toLocaleString();
}
const BADGE: Record<string, string> = { ONLINE: 'bg-green-500/20 text-green-400', OFFLINE: 'bg-red-500/20 text-red-400' };
const badge = (s: string) => 'px-2 py-1 rounded text-xs font-semibold ' + (BADGE[s] || 'bg-slate-600/40 text-slate-300');

export default function IspOltDetails({ oltId, onClose, onChanged }: any) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [polling, setPolling] = useState(false);
  const [tick, setTick] = useState(0);
  const [port, setPort] = useState('');
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    let cancelled = false;
    let timer: any = null;
    const load = async () => {
      try {
        const d = await api('/isp/olts/' + oltId + '/details');
        if (cancelled) return;
        setData(d); setError('');
        // a slow poll keeps running on the server: look again until it is done
        if (d.polling) timer = setTimeout(load, 4000);
        else setNote('');
      } catch (e: any) { if (!cancelled) setError(e.message || 'Failed to load OLT details'); }
    };
    load();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [oltId, tick]);

  const poll = async () => {
    setError(''); setNote(''); setPolling(true);
    try {
      const r = await api('/isp/olts/' + oltId + '/check', { method: 'POST' });
      if (r.running) setNote(r.message);
      setTick((x) => x + 1);
      onChanged();
    } catch (e: any) { setError(e.message || 'Poll failed'); } finally { setPolling(false); }
  };

  const olt = data && data.olt;
  const diag = olt && olt.lastDiagnostic;
  const isLow = (o: any) => o.status === 'ONLINE' && o.rxPowerDbm !== null && o.rxPowerDbm < data.lowDbm;
  const needle = q.trim().toLowerCase();
  const onus: any[] = data ? data.onus.filter((o: any) =>
    (!port || o.ponPort === port) &&
    (!filter || (filter === 'LOW' ? isLow(o) : o.status === filter)) &&
    (!needle || [o.onuKey, o.name, o.mac, o.serial].join(' ').toLowerCase().indexOf(needle) !== -1)) : [];
  const na = (v: any) => (v === null || v === undefined ? 'N/A' : v);
  const btn = 'px-3 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 ';
  const sel = 'px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white';

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-3 z-50">
      <div className="bg-slate-900 text-white border border-slate-700 rounded-xl p-5 max-w-5xl w-full max-h-[94vh] overflow-y-auto">
        <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
          <div>
            <h3 className="text-xl font-bold">{olt ? olt.name : 'OLT details'} {olt && <span className={badge(olt.status)}>{olt.status}</span>}</h3>
            {olt && <p className="text-xs text-slate-400">{olt.brand} {olt.oltModel || ''} | <span className="font-mono">{olt.ipAddress}:{olt.snmpPort}</span> | Parent: {data.parentRouter ? data.parentRouter.name + ' (' + data.parentRouter.status + ')' : 'none'}</p>}
            {olt && <p className="text-xs text-slate-500">Last poll: {fmt(olt.lastPollAt)}{olt.detectedProfile ? ' | Profile: ' + olt.detectedProfile : ''}{olt.simulation ? ' | Simulation mode' : ''}</p>}
          </div>
          <div className="flex gap-2">
            <button onClick={poll} disabled={polling || !!(data && data.polling)} className={btn + 'bg-green-600 hover:bg-green-500'}>{polling || (data && data.polling) ? 'Polling...' : 'Poll / Check Now'}</button>
            <button onClick={onClose} className={btn + 'bg-slate-700 hover:bg-slate-600'}>Close</button>
          </div>
        </div>
        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-3 text-sm">{error}</div>}
        {note && <div className="bg-yellow-500/10 border border-yellow-500/40 text-yellow-300 p-3 rounded-lg mb-3 text-sm">{note}</div>}
        {!data ? (!error && <p className="text-slate-400">Loading...</p>) : (
          <>
            {olt.lastMessage && <div className="bg-slate-800 border border-slate-700 rounded-lg p-3 mb-3 text-sm break-words">{olt.lastMessage}</div>}
            <div className="grid grid-cols-3 gap-2 mb-3 text-center">
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-3"><p className="text-xs text-slate-400">Online ONU</p><p className="text-2xl font-bold text-green-400">{na(olt.onuActive)}</p></div>
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-3"><p className="text-xs text-slate-400">Offline ONU</p><p className="text-2xl font-bold text-red-400">{na(olt.onuOffline)}</p></div>
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-3"><p className="text-xs text-slate-400">Low signal (below {data.lowDbm} dBm)</p><p className="text-2xl font-bold text-yellow-400">{na(olt.onuLowSignal)}</p></div>
            </div>
            {diag && diag.steps && (
              <details className="bg-slate-800 border border-slate-700 rounded-lg p-3 mb-3" open={diag.code !== 'OK' && diag.code !== 'SIMULATION'}>
                <summary className="cursor-pointer text-sm font-semibold">Diagnostics ({diag.code})</summary>
                <ul className="mt-2 space-y-1">
                  {diag.steps.map((s: any, i: number) => (
                    <li key={i} className="text-sm break-words"><span className={s.ok ? 'text-green-400' : 'text-red-400'}>{s.ok ? 'OK' : 'FAIL'}</span> <b>{s.step}:</b> <span className="text-slate-300">{s.detail}</span></li>
                  ))}
                </ul>
                {olt.sysDescr && <p className="text-xs text-slate-500 mt-2 break-words">Device: {olt.sysDescr}</p>}
              </details>
            )}
            {!data.hasOnuData ? <p className="text-slate-400 text-sm">{data.note}</p> : (
              <>
                {(olt.status !== 'ONLINE' || olt.onuActive === null) && <p className="text-xs text-yellow-300 mb-2">The ONU list below is from an earlier successful poll. It is not current.</p>}
                <h4 className="font-bold mb-2">PON ports</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
                  {data.ports.map((p: any) => (
                    <button key={p.port} type="button" onClick={() => setPort(port === p.port ? '' : p.port)} className={'text-left bg-slate-800 border rounded-lg p-3 hover:border-blue-500 ' + (port === p.port ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-700')}>
                      <p className="text-sm font-semibold">PON {p.port} <span className="text-slate-500">({p.total})</span></p>
                      <p className="text-xs"><span className="text-green-400">{p.online} online</span> | <span className="text-red-400">{p.offline} offline</span>{p.unknown ? ' | ' + p.unknown + ' unknown' : ''}</p>
                      <p className="text-xs text-slate-400">Low: <span className="text-yellow-400">{p.low}</span> | Avg: {p.avgRx === null ? 'N/A' : p.avgRx + ' dBm'}</p>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 mb-2 items-center">
                  <h4 className="font-bold mr-auto">ONU list ({onus.length}){port ? ' - PON ' + port : ''}</h4>
                  <input className={sel} placeholder="Search ONU, MAC, serial" value={q} onChange={(e) => setQ(e.target.value)} />
                  <select className={sel} value={filter} onChange={(e) => setFilter(e.target.value)}>
                    <option value="">All</option><option value="ONLINE">Online</option><option value="OFFLINE">Offline</option><option value="LOW">Low signal</option>
                  </select>
                </div>
                <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-700"><tr><th className="px-3 py-2">ONU</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">MAC / Serial</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Rx dBm</th><th className="px-3 py-2">Tx dBm</th></tr></thead>
                    <tbody>
                      {onus.slice(0, 500).map((o) => (
                        <tr key={o.id} className="border-t border-slate-700">
                          <td className="px-3 py-2 font-mono">{o.onuKey}</td>
                          <td className="px-3 py-2">{o.name || '-'}</td>
                          <td className="px-3 py-2 font-mono text-xs">{o.mac || o.serial || '-'}</td>
                          <td className="px-3 py-2"><span className={badge(o.status)}>{o.status}</span></td>
                          <td className={'px-3 py-2 font-semibold ' + (isLow(o) ? 'text-yellow-400' : '')}>{o.rxPowerDbm === null ? 'N/A' : o.rxPowerDbm}{isLow(o) ? ' (LOW)' : ''}</td>
                          <td className="px-3 py-2">{na(o.txPowerDbm)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {onus.length > 500 && <p className="text-xs text-slate-500 mt-1">Showing the first 500. Pick a PON port or search to narrow down.</p>}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
