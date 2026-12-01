'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from './hrApi';

const EVERY_MS = 5000;

function speed(bps: number | null) {
  if (bps === null) return '...';
  if (bps >= 1e9) return (bps / 1e9).toFixed(2) + ' Gbps';
  if (bps >= 1e6) return (bps / 1e6).toFixed(2) + ' Mbps';
  if (bps >= 1e3) return (bps / 1e3).toFixed(1) + ' Kbps';
  return Math.round(bps) + ' bps';
}

// Live view: reads the router again 5 seconds after the last answer. Speed = byte counter difference / time.
export default function IspRouterDetails({ router, onClose }: any) {
  const [data, setData] = useState<any>(null);
  const [rates, setRates] = useState<Record<string, { rx: number; tx: number }>>({});
  const [error, setError] = useState('');
  const [live, setLive] = useState(true);
  const [tick, setTick] = useState(0);
  const prev = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: any = null;
    const load = async () => {
      try {
        const d = await api('/isp/routers/' + router.id + '/details');
        if (cancelled) return;
        const now: Record<string, { rx: number; tx: number }> = {};
        const old = prev.current;
        if (d.ok && old && d.serverTime > old.time) {
          const sec = (d.serverTime - old.time) / 1000;
          d.interfaces.forEach((i: any) => {
            const o = old.map[i.name];
            if (!o) return;
            const rx = Number(i.rxByte) - o.rx;
            const tx = Number(i.txByte) - o.tx;
            if (rx >= 0 && tx >= 0) now[i.name] = { rx: (rx * 8) / sec, tx: (tx * 8) / sec };
          });
        }
        if (d.ok) {
          const map: any = {};
          d.interfaces.forEach((i: any) => { map[i.name] = { rx: Number(i.rxByte), tx: Number(i.txByte) }; });
          prev.current = { time: d.serverTime, map };
        } else {
          prev.current = null;
        }
        setRates(now);
        setData(d);
        setError('');
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Failed to load router details');
      } finally {
        if (!cancelled && live) timer = setTimeout(load, EVERY_MS);
      }
    };
    load();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [router.id, live, tick]);

  const res = data && data.resource;
  const list: any[] = (data && data.interfaces) || [];
  const state = (i: any) => (i.disabled ? 'DISABLED' : i.running ? 'UP' : 'DOWN');
  const cls: Record<string, string> = { UP: 'bg-green-500/20 text-green-400', DOWN: 'bg-red-500/20 text-red-400', DISABLED: 'bg-slate-600/40 text-slate-300' };
  const count = (s: string) => list.filter((i) => state(i) === s).length;
  const btn = 'px-3 py-2 rounded-lg text-sm font-semibold ';

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-3 z-50">
      <div className="bg-slate-900 text-white border border-slate-700 rounded-xl p-5 max-w-4xl w-full max-h-[94vh] overflow-y-auto">
        <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
          <div>
            <h3 className="text-xl font-bold">{router.name}</h3>
            <p className="text-xs text-slate-400 font-mono">{router.ipAddress}:{router.apiPort}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setLive(!live)} className={btn + (live ? 'bg-green-600 hover:bg-green-500' : 'bg-slate-700 hover:bg-slate-600')}>{live ? 'Live: ON' : 'Live: OFF'}</button>
            <button onClick={() => setTick(tick + 1)} className={btn + 'bg-blue-600 hover:bg-blue-500'}>Refresh</button>
            <button onClick={onClose} className={btn + 'bg-slate-700 hover:bg-slate-600'}>Close</button>
          </div>
        </div>
        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-3 text-sm">{error}</div>}
        {!data ? (!error && <p className="text-slate-400">Connecting to the router...</p>) : (
          <>
            {!data.ok && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-3 text-sm">Router DOWN / not reachable: {data.message}</div>}
            {data.simulated && <p className="text-xs text-purple-300 mb-3">Simulation mode: demo data.</p>}
            {data.alerts && data.alerts.length > 0 && (
              <div className="bg-red-500/10 border border-red-500/60 text-red-300 p-3 rounded-lg mb-3 text-sm">
                {data.alerts.map((a: any) => <p key={a.id}>{new Date(a.createdAt).toLocaleString()} - {a.message}</p>)}
              </div>
            )}
            {res && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
                {[['Identity', res.identity], ['RouterOS', res.version + (res.boardName ? ' / ' + res.boardName : '')], ['Uptime', res.uptime], ['CPU load', res.cpuLoad + '%'],
                  ['Free memory', Math.round(res.freeMemory / 1048576) + ' / ' + Math.round(res.totalMemory / 1048576) + ' MB'], ['PPPoE online', data.pppActive === undefined ? 'N/A' : data.pppActive],
                  ['Interfaces up', count('UP')], ['Down / disabled', count('DOWN') + ' / ' + count('DISABLED')]].map(([k, v]: any) => (
                  <div key={k} className="bg-slate-800 border border-slate-700 rounded-lg p-3"><p className="text-xs text-slate-400">{k}</p><p className="text-sm font-semibold break-words">{v}</p></div>
                ))}
              </div>
            )}
            {list.length > 0 && (
              <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-700"><tr><th className="px-3 py-2">Interface</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Rx (in)</th><th className="px-3 py-2">Tx (out)</th></tr></thead>
                  <tbody>
                    {list.map((i) => (
                      <tr key={i.name} className="border-t border-slate-700">
                        <td className="px-3 py-2 font-mono">{i.name}{i.comment ? <p className="text-xs text-slate-500">{i.comment}</p> : null}</td>
                        <td className="px-3 py-2">{i.type}</td>
                        <td className="px-3 py-2"><span className={'px-2 py-1 rounded text-xs font-semibold ' + cls[state(i)]}>{state(i)}</span></td>
                        <td className="px-3 py-2 text-green-400">{speed(rates[i.name] ? rates[i.name].rx : null)}</td>
                        <td className="px-3 py-2 text-blue-400">{speed(rates[i.name] ? rates[i.name].tx : null)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
