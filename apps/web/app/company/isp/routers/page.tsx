'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../../components/hrApi';
import IspRouterDetails from '../../../../components/IspRouterDetails';

const INPUT = 'px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg w-full text-sm text-white';
const EMPTY: any = { name: '', ipAddress: '', apiPort: '8728', username: 'admin', password: '', simulation: false };

function fmt(v: any) {
  if (!v) return 'never';
  const d = new Date(v);
  return isNaN(d.getTime()) ? 'never' : d.toLocaleString();
}

export default function IspRoutersPage() {
  const [routers, setRouters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [form, setForm] = useState<any>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState('');
  const [testing, setTesting] = useState(false);
  const [testRes, setTestRes] = useState<any>(null);
  const [reload, setReload] = useState(0);
  const [detail, setDetail] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await api('/isp/routers');
        if (!cancelled) { setRouters(Array.isArray(r) ? r : []); setError(''); }
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Failed to load routers');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [reload]);

  const openNew = () => { setFormError(''); setTestRes(null); setEditId(null); setForm({ ...EMPTY }); };
  const openEdit = (r: any) => {
    setFormError('');
    setEditId(r.id);
    setTestRes(null);
    setForm({ name: r.name, ipAddress: r.ipAddress, apiPort: String(r.apiPort), username: r.username, password: '', simulation: !!r.simulation, hasPassword: !!r.hasPassword });
  };

  const save = async () => {
    setFormError('');
    setSaving(true);
    try {
      const body: any = { ...form };
      delete body.hasPassword;
      if (!body.password) delete body.password;
      await api(editId ? '/isp/routers/' + editId : '/isp/routers', { method: editId ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      setOk(editId ? 'Router updated' : 'Router added');
      setForm(null);
      setReload(reload + 1);
    } catch (e: any) {
      setFormError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const test = async (r: any) => {
    setError(''); setOk(''); setBusy(r.id);
    try {
      const res = await api('/isp/routers/' + r.id + '/test', { method: 'POST' });
      if (res.ok) setOk(r.name + ': ' + res.message); else setError(r.name + ': ' + res.message);
      setReload(reload + 1);
    } catch (e: any) {
      setError(e.message || 'Test failed');
    } finally {
      setBusy('');
    }
  };

  // Test Connection from inside the Add / Edit form (works before saving)
  const testForm = async () => {
    setTestRes(null);
    setTesting(true);
    try {
      const body: any = { ipAddress: form.ipAddress, apiPort: form.apiPort, username: form.username, simulation: !!form.simulation };
      if (editId) body.id = editId;
      if (form.password) body.password = form.password;
      const res = await api('/isp/routers/test-connection', { method: 'POST', body: JSON.stringify(body) });
      setTestRes(res);
    } catch (e: any) {
      setTestRes({ ok: false, message: e.message || 'Test failed' });
    } finally {
      setTesting(false);
    }
  };

  const remove = async (r: any) => {
    if (!confirm('Delete router "' + r.name + '"? Subscribers linked to it will be unlinked.')) return;
    setError(''); setOk('');
    try {
      await api('/isp/routers/' + r.id, { method: 'DELETE' });
      setOk('Router deleted');
      setReload(reload + 1);
    } catch (e: any) { setError(e.message || 'Failed to delete'); }
  };

  const set = (k: string, v: any) => setForm({ ...form, [k]: v });

  return (
    <div className="p-4 md:p-8 text-white">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">MikroTik Routers</h2>
        <div className="flex gap-2">
          <button onClick={() => setReload((x) => x + 1)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Refresh</button>
          <button onClick={openNew} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">+ Add Router</button>
        </div>
      </div>

      <p className="text-sm text-slate-400 mb-4">
        The server talks to the router through the RouterOS API (RouterOS 6.43 or newer, service &quot;api&quot; enabled). Turn on Simulation mode to test the software without a real router.
      </p>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {ok && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{ok}</div>}

      {loading ? <p className="text-slate-400">Loading...</p> : routers.length === 0 ? <p className="text-slate-400">No routers yet.</p> : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3">Router</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last checked</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {routers.map((r) => (
                <tr key={r.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-sm font-medium">{r.name}<p className="text-xs text-slate-500">user: {r.username}</p></td>
                  <td className="px-4 py-3 text-sm font-mono">{r.ipAddress}:{r.apiPort}</td>
                  <td className="px-4 py-3 text-sm">{r.simulation ? <span className="px-2 py-1 rounded text-xs bg-purple-500/20 text-purple-300">Simulation</span> : <span className="px-2 py-1 rounded text-xs bg-slate-700 text-slate-300">Live</span>}</td>
                  <td className="px-4 py-3">
                    <span className={'px-2 py-1 rounded text-xs font-semibold ' + (r.status === 'ONLINE' ? 'bg-green-500/20 text-green-400' : r.status === 'OFFLINE' ? 'bg-red-500/20 text-red-400' : 'bg-slate-600/40 text-slate-300')}>{r.status}</span>
                    {r.lastMessage ? <p className="text-xs text-slate-500 mt-1 max-w-xs">{r.lastMessage}</p> : null}
                  </td>
                  <td className="px-4 py-3 text-sm">{fmt(r.lastCheckedAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => test(r)} disabled={busy !== ''} className="px-2 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold disabled:opacity-50">{busy === r.id ? 'Testing...' : 'Test Connection'}</button>
                      <button onClick={() => setDetail(r)} className="px-2 py-1 bg-slate-600 hover:bg-slate-500 rounded text-xs font-semibold">Details / Live</button>
                      <button onClick={() => openEdit(r)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Edit</button>
                      <button onClick={() => remove(r)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && <IspRouterDetails router={detail} onClose={() => setDetail(null)} />}

      {form && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 max-w-md w-full max-h-[92vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">{editId ? 'Edit Router' : 'Add Router'}</h3>
            {formError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{formError}</div>}
            <div className="space-y-3">
              <input className={INPUT} placeholder="Router name *" value={form.name} onChange={(e) => set('name', e.target.value)} />
              <input className={INPUT} placeholder="IP address / host *" value={form.ipAddress} onChange={(e) => set('ipAddress', e.target.value)} />
              <input className={INPUT} type="number" placeholder="API port (default 8728)" value={form.apiPort} onChange={(e) => set('apiPort', e.target.value)} />
              <input className={INPUT} placeholder="Username *" value={form.username} onChange={(e) => set('username', e.target.value)} />
              <input className={INPUT} type="password" placeholder={editId && form.hasPassword ? 'Password (leave blank to keep)' : 'Password'} value={form.password} onChange={(e) => set('password', e.target.value)} />
              <div>
                <button type="button" onClick={testForm} disabled={testing} className="w-full px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg text-sm font-semibold disabled:opacity-50">
                  {testing ? 'Testing connection...' : 'Test Connection'}
                </button>
                {testRes && (
                  <div className={'mt-2 p-3 rounded-lg text-sm border ' + (testRes.ok ? 'bg-green-500/20 border-green-500 text-green-400' : 'bg-red-500/20 border-red-500 text-red-400')}>
                    <p className="font-semibold">{testRes.ok ? 'Connected' : 'Connection failed' + (testRes.stage ? ' (' + testRes.stage + ')' : '')}</p>
                    <p className="break-words">{testRes.message}</p>
                    {testRes.ok && testRes.accessLevel === 'read' && (
                      <p className="mt-1 text-yellow-300">Read-only user: users and profiles can be read, but PPPoE users cannot be created. Use a user from the write or full group.</p>
                    )}
                  </div>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={!!form.simulation} onChange={(e) => set('simulation', e.target.checked)} />
                Simulation mode (no real router is contacted)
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
