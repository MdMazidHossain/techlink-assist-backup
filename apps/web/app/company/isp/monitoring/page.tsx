'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../../components/hrApi';

const INPUT = 'px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg w-full text-sm text-white';
const BRANDS = ['Huawei', 'ZTE', 'VSOL', 'BDCOM', 'C-Data'];
const EMPTY: any = { name: '', ipAddress: '', brandSel: 'Huawei', brandCustom: '', totalPonPorts: '8', simulation: false };

function fmt(v: any) {
  if (!v) return 'never';
  const d = new Date(v);
  return isNaN(d.getTime()) ? 'never' : d.toLocaleString();
}
function badge(status: string) {
  if (status === 'ONLINE') return 'bg-green-500/20 text-green-400';
  if (status === 'OFFLINE') return 'bg-red-500/20 text-red-400';
  return 'bg-slate-600/40 text-slate-300';
}

export default function IspMonitoringPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState('');
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState<any>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const d = await api('/isp/monitoring/overview');
        if (!cancelled) { setData(d); setError(''); }
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Failed to load monitoring data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    const t = setInterval(load, 30000);
    return () => { cancelled = true; clearInterval(t); };
  }, [reload]);

  const checkAll = async () => {
    setError(''); setOk(''); setBusy('all');
    try {
      const d = await api('/isp/monitoring/check-all', { method: 'POST' });
      setData(d);
      setOk('All devices checked');
    } catch (e: any) { setError(e.message || 'Check failed'); } finally { setBusy(''); }
  };

  const checkOlt = async (o: any) => {
    setError(''); setOk(''); setBusy(o.id);
    try {
      await api('/isp/olts/' + o.id + '/check', { method: 'POST' });
      setReload(reload + 1);
    } catch (e: any) { setError(e.message || 'Check failed'); } finally { setBusy(''); }
  };

  const openNew = () => { setFormError(''); setEditId(null); setForm({ ...EMPTY }); };
  const openEdit = (o: any) => {
    setFormError('');
    setEditId(o.id);
    const known = BRANDS.indexOf(o.brand) !== -1;
    setForm({
      name: o.name, ipAddress: o.ipAddress, brandSel: known ? o.brand : 'Other', brandCustom: known ? '' : o.brand,
      totalPonPorts: String(o.totalPonPorts), simulation: !!o.simulation,
    });
  };

  const save = async () => {
    setFormError('');
    setSaving(true);
    try {
      const body = {
        name: form.name, ipAddress: form.ipAddress,
        brand: form.brandSel === 'Other' ? form.brandCustom : form.brandSel,
        totalPonPorts: form.totalPonPorts, simulation: !!form.simulation,
      };
      await api(editId ? '/isp/olts/' + editId : '/isp/olts', { method: editId ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      setOk(editId ? 'OLT updated' : 'OLT added');
      setForm(null);
      setReload(reload + 1);
    } catch (e: any) {
      setFormError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (o: any) => {
    if (!confirm('Delete OLT "' + o.name + '"?')) return;
    setError(''); setOk('');
    try {
      await api('/isp/olts/' + o.id, { method: 'DELETE' });
      setOk('OLT deleted');
      setReload(reload + 1);
    } catch (e: any) { setError(e.message || 'Failed to delete'); }
  };

  const set = (k: string, v: any) => setForm({ ...form, [k]: v });
  const t = data ? data.totals : null;

  return (
    <div className="p-4 md:p-8 text-white">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Router &amp; OLT Monitoring</h2>
        <div className="flex gap-2">
          <button onClick={checkAll} disabled={busy !== ''} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{busy === 'all' ? 'Checking...' : 'Check All Now'}</button>
          <button onClick={openNew} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">+ Add OLT</button>
        </div>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {ok && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{ok}</div>}

      {loading ? <p className="text-slate-400">Loading...</p> : !data ? null : (
        <>
          {t.onuLowSignal > 0 && (
            <div className="bg-red-500/10 border border-red-500/60 text-red-300 p-3 rounded-lg mb-4 text-sm">
              Low optical power alert: {t.onuLowSignal} ONU(s) report a weak signal. Check the fibre and connectors on the affected PON ports.
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4"><p className="text-xs text-slate-400">Routers online</p><p className="text-2xl font-bold text-green-400">{t.routersOnline}<span className="text-sm text-slate-500"> / {t.routers}</span></p></div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4"><p className="text-xs text-slate-400">OLTs online</p><p className="text-2xl font-bold text-green-400">{t.oltsOnline}<span className="text-sm text-slate-500"> / {t.olts}</span></p></div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4"><p className="text-xs text-slate-400">Active ONU</p><p className="text-2xl font-bold">{t.onuActive}</p></div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4"><p className="text-xs text-slate-400">Offline ONU</p><p className="text-2xl font-bold text-red-400">{t.onuOffline}</p></div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4"><p className="text-xs text-slate-400">Low signal ONU</p><p className="text-2xl font-bold text-yellow-400">{t.onuLowSignal}</p></div>
          </div>

          <h3 className="text-lg font-bold mb-3">Routers</h3>
          {data.routers.length === 0 ? <p className="text-slate-400 mb-6 text-sm">No routers. Add them from the MikroTik Routers page.</p> : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
              {data.routers.map((r: any) => (
                <div key={r.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
                  <div className="flex justify-between items-start">
                    <div><p className="font-semibold">{r.name}</p><p className="text-xs text-slate-500 font-mono">{r.ipAddress}:{r.apiPort}</p></div>
                    <span className={'px-2 py-1 rounded text-xs font-semibold ' + badge(r.status)}>{r.status}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">Checked: {fmt(r.lastCheckedAt)}</p>
                  {r.lastMessage ? <p className="text-xs text-slate-400 mt-1">{r.lastMessage}</p> : null}
                </div>
              ))}
            </div>
          )}

          <h3 className="text-lg font-bold mb-3">OLTs</h3>
          {data.olts.length === 0 ? <p className="text-slate-400 text-sm">No OLTs yet. Press &quot;+ Add OLT&quot;.</p> : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {data.olts.map((o: any) => (
                <div key={o.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
                  <div className="flex justify-between items-start">
                    <div><p className="font-semibold">{o.name}</p><p className="text-xs text-slate-500">{o.brand} &middot; {o.totalPonPorts} PON &middot; <span className="font-mono">{o.ipAddress}</span></p></div>
                    <span className={'px-2 py-1 rounded text-xs font-semibold ' + badge(o.status)}>{o.status}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                    <div className="bg-slate-900 rounded-lg p-2"><p className="text-xs text-slate-500">Active</p><p className="font-bold">{o.onuActive === null || o.onuActive === undefined ? 'N/A' : o.onuActive}</p></div>
                    <div className="bg-slate-900 rounded-lg p-2"><p className="text-xs text-slate-500">Offline</p><p className="font-bold text-red-400">{o.onuOffline === null || o.onuOffline === undefined ? 'N/A' : o.onuOffline}</p></div>
                    <div className="bg-slate-900 rounded-lg p-2"><p className="text-xs text-slate-500">Low signal</p><p className="font-bold text-yellow-400">{o.onuLowSignal === null || o.onuLowSignal === undefined ? 'N/A' : o.onuLowSignal}</p></div>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">{o.simulation ? 'Simulation mode. ' : ''}Checked: {fmt(o.lastPingAt)}</p>
                  {o.lastMessage ? <p className="text-xs text-slate-400 mt-1">{o.lastMessage}</p> : null}
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => checkOlt(o)} disabled={busy !== ''} className="px-2 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold disabled:opacity-50">{busy === o.id ? '...' : 'Check'}</button>
                    <button onClick={() => openEdit(o)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Edit</button>
                    <button onClick={() => remove(o)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {form && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 max-w-md w-full max-h-[92vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">{editId ? 'Edit OLT' : 'Add OLT'}</h3>
            {formError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{formError}</div>}
            <div className="space-y-3">
              <input className={INPUT} placeholder="OLT name *" value={form.name} onChange={(e) => set('name', e.target.value)} />
              <input className={INPUT} placeholder="IP address *" value={form.ipAddress} onChange={(e) => set('ipAddress', e.target.value)} />
              <select className={INPUT} value={form.brandSel} onChange={(e) => set('brandSel', e.target.value)}>
                {BRANDS.map((b) => <option key={b} value={b}>{b}</option>)}
                <option value="Other">Other (type below)</option>
              </select>
              {form.brandSel === 'Other' && <input className={INPUT} placeholder="Brand name *" value={form.brandCustom} onChange={(e) => set('brandCustom', e.target.value)} />}
              <input className={INPUT} type="number" min={1} max={256} placeholder="Total PON ports" value={form.totalPonPorts} onChange={(e) => set('totalPonPorts', e.target.value)} />
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={!!form.simulation} onChange={(e) => set('simulation', e.target.checked)} />
                Simulation mode (demo ONU numbers)
              </label>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={save} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
              <button onClick={() => setForm(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
