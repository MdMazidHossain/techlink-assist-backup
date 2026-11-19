'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../../components/hrApi';

const STATUSES = ['ACTIVE', 'EXPIRED', 'SUSPENDED', 'PENDING'];
const STATUS_CLS: Record<string, string> = {
  ACTIVE: 'bg-green-500/20 text-green-400',
  EXPIRED: 'bg-orange-500/20 text-orange-400',
  SUSPENDED: 'bg-red-500/20 text-red-400',
  PENDING: 'bg-yellow-500/20 text-yellow-400',
};
const INPUT = 'px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg w-full text-sm text-white';

const EMPTY_SUB: any = {
  name: '', phone: '', email: '', address: '', zone: '', subZone: '', packageId: '', routerId: '',
  pppoeUsername: '', pppoePassword: '', staticIp: '', onuMac: '', oltPort: '',
  gpsLat: '', gpsLng: '', status: 'ACTIVE', billingDay: '1',
};
const EMPTY_PKG: any = { name: '', bandwidthMbps: '', mikrotikProfile: '', monthlyPrice: '' };

export default function IspSubscribersPage() {
  const [tab, setTab] = useState<'subscribers' | 'packages'>('subscribers');
  const [subs, setSubs] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [zones, setZones] = useState<string[]>([]);
  const [routers, setRouters] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [zone, setZone] = useState('');
  const [status, setStatus] = useState('');
  const [packageId, setPackageId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [reload, setReload] = useState(0);

  const [subForm, setSubForm] = useState<any>(null);
  const [subId, setSubId] = useState<string | null>(null);
  const [pkgForm, setPkgForm] = useState<any>(null);
  const [pkgId, setPkgId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadPackages = async () => {
    try { setPackages(await api('/isp/packages')); } catch (e: any) { setError(e.message || 'Failed to load packages'); }
  };
  const loadRouters = async () => {
    try { const r = await api('/isp/routers'); setRouters(Array.isArray(r) ? r : []); } catch (e) { /* module may be off */ }
  };
  const loadZones = async () => {
    try { const z = await api('/isp/subscribers/zones'); setZones(Array.isArray(z) ? z : []); } catch (e) { /* ignore */ }
  };
  const loadSubs = async () => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (zone) p.set('zone', zone);
    if (status) p.set('status', status);
    if (packageId) p.set('packageId', packageId);
    try {
      const d = await api('/isp/subscribers?' + p.toString());
      setSubs(Array.isArray(d) ? d : []);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load subscribers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadPackages(); loadZones(); loadRouters(); }, [reload]);
  useEffect(() => {
    const t = setTimeout(loadSubs, 250);
    return () => clearTimeout(t);
  }, [q, zone, status, packageId, reload]);

  // ---------- subscribers ----------
  const openNewSub = () => {
    setFormError('');
    setSubId(null);
    setSubForm({ ...EMPTY_SUB, packageId: packages.length > 0 ? packages[0].id : '' });
  };
  const openEditSub = (s: any) => {
    setFormError('');
    setSubId(s.id);
    setSubForm({
      name: s.name || '', phone: s.phone || '', email: s.email || '', address: s.address || '',
      zone: s.zone || '', subZone: s.subZone || '', packageId: s.packageId || '', routerId: s.routerId || '',
      pppoeUsername: s.pppoeUsername || '', pppoePassword: '', staticIp: s.staticIp || '',
      onuMac: s.onuMac || '', oltPort: s.oltPort || '',
      gpsLat: s.gpsLat === null || s.gpsLat === undefined ? '' : String(s.gpsLat),
      gpsLng: s.gpsLng === null || s.gpsLng === undefined ? '' : String(s.gpsLng),
      status: s.status || 'ACTIVE', billingDay: String(s.billingDay || 1), hasPassword: !!s.hasPassword,
    });
  };
  const saveSub = async () => {
    setFormError('');
    setSaving(true);
    try {
      const body: any = { ...subForm };
      delete body.hasPassword;
      if (!body.pppoePassword) delete body.pppoePassword;
      await api(subId ? '/isp/subscribers/' + subId : '/isp/subscribers', {
        method: subId ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      });
      setOk(subId ? 'Subscriber updated' : 'Subscriber created');
      setSubForm(null);
      setReload(reload + 1);
    } catch (e: any) {
      setFormError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };
  const toggleStatus = async (s: any) => {
    setError(''); setOk('');
    try {
      const res: any = await api('/isp/subscribers/' + s.id + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ status: s.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }),
      });
      if (res && res.routerSync && res.routerSync.message) {
        setOk('Router: ' + (res.routerSync.ok === false ? 'FAILED - ' : '') + res.routerSync.message);
      }
      setReload(reload + 1);
    } catch (e: any) { setError(e.message || 'Failed to change status'); }
  };
  const deleteSub = async (s: any) => {
    if (!confirm('Delete subscriber "' + s.name + '" and all of their bills?')) return;
    setError(''); setOk('');
    try {
      await api('/isp/subscribers/' + s.id, { method: 'DELETE' });
      setOk('Subscriber deleted');
      setReload(reload + 1);
    } catch (e: any) { setError(e.message || 'Failed to delete'); }
  };

  // ---------- packages ----------
  const openNewPkg = () => { setFormError(''); setPkgId(null); setPkgForm({ ...EMPTY_PKG }); };
  const openEditPkg = (p: any) => {
    setFormError('');
    setPkgId(p.id);
    setPkgForm({ name: p.name, bandwidthMbps: String(p.bandwidthMbps), mikrotikProfile: p.mikrotikProfile || '', monthlyPrice: String(p.monthlyPrice) });
  };
  const savePkg = async () => {
    setFormError('');
    setSaving(true);
    try {
      await api(pkgId ? '/isp/packages/' + pkgId : '/isp/packages', {
        method: pkgId ? 'PATCH' : 'POST',
        body: JSON.stringify(pkgForm),
      });
      setOk(pkgId ? 'Package updated' : 'Package created');
      setPkgForm(null);
      setReload(reload + 1);
    } catch (e: any) {
      setFormError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };
  const deletePkg = async (p: any) => {
    if (!confirm('Delete package "' + p.name + '"?')) return;
    setError(''); setOk('');
    try {
      await api('/isp/packages/' + p.id, { method: 'DELETE' });
      setOk('Package deleted');
      setReload(reload + 1);
    } catch (e: any) { setError(e.message || 'Failed to delete'); }
  };

  const setS = (k: string, v: string) => setSubForm({ ...subForm, [k]: v });
  const setP = (k: string, v: string) => setPkgForm({ ...pkgForm, [k]: v });

  return (
    <div className="p-4 md:p-8 text-white">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Subscribers &amp; Packages</h2>
        <button onClick={tab === 'subscribers' ? openNewSub : openNewPkg} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">
          {tab === 'subscribers' ? '+ New Subscriber' : '+ New Package'}
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        <button onClick={() => setTab('subscribers')} className={'px-4 py-2 rounded-lg text-sm font-semibold ' + (tab === 'subscribers' ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600')}>Subscribers ({subs.length})</button>
        <button onClick={() => setTab('packages')} className={'px-4 py-2 rounded-lg text-sm font-semibold ' + (tab === 'packages' ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600')}>Packages ({packages.length})</button>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {ok && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{ok}</div>}

      {tab === 'subscribers' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, PPPoE, IP, ONU MAC..." className={INPUT} />
            <select value={zone} onChange={(e) => setZone(e.target.value)} className={INPUT}>
              <option value="">All zones</option>
              {zones.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={INPUT}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={packageId} onChange={(e) => setPackageId(e.target.value)} className={INPUT}>
              <option value="">All packages</option>
              {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          {packages.length === 0 && (
            <div className="bg-yellow-500/10 border border-yellow-500/40 text-yellow-300 p-3 rounded-lg mb-4 text-sm">
              Create at least one package first (Packages tab), then add subscribers.
            </div>
          )}

          {loading ? <p className="text-slate-400">Loading...</p> : subs.length === 0 ? <p className="text-slate-400">No subscribers found.</p> : (
            <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-700">
                  <tr>
                    <th className="px-4 py-3">Subscriber</th>
                    <th className="px-4 py-3">Zone</th>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">PPPoE / IP</th>
                    <th className="px-4 py-3">Bill day</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {subs.map((s) => (
                    <tr key={s.id} className="border-t border-slate-700">
                      <td className="px-4 py-3 text-sm">{s.name}<p className="text-xs text-slate-500">{s.phone}</p></td>
                      <td className="px-4 py-3 text-sm">{s.zone || '-'}{s.subZone ? <span className="text-slate-500"> / {s.subZone}</span> : null}</td>
                      <td className="px-4 py-3 text-sm">{s.ispPackage ? s.ispPackage.name : '-'}<p className="text-xs text-slate-500">{s.ispPackage ? s.ispPackage.bandwidthMbps + ' Mbps' : ''}</p></td>
                      <td className="px-4 py-3 text-sm font-mono">{s.pppoeUsername || '-'}<p className="text-xs text-slate-500">{s.staticIp || ''}</p></td>
                      <td className="px-4 py-3 text-sm">{s.billingDay}</td>
                      <td className="px-4 py-3"><span className={'px-2 py-1 rounded text-xs font-semibold ' + (STATUS_CLS[s.status] || '')}>{s.status}</span></td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button onClick={() => toggleStatus(s)} className={'px-2 py-1 rounded text-xs font-semibold ' + (s.status === 'ACTIVE' ? 'bg-orange-600 hover:bg-orange-500' : 'bg-green-600 hover:bg-green-500')}>
                            {s.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </button>
                          <button onClick={() => openEditSub(s)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Edit</button>
                          <button onClick={() => deleteSub(s)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'packages' && (
        packages.length === 0 ? <p className="text-slate-400">No packages yet.</p> : (
          <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-700">
                <tr>
                  <th className="px-4 py-3">Package</th>
                  <th className="px-4 py-3">Speed</th>
                  <th className="px-4 py-3">MikroTik profile</th>
                  <th className="px-4 py-3">Monthly price</th>
                  <th className="px-4 py-3">Subscribers</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {packages.map((p) => (
                  <tr key={p.id} className="border-t border-slate-700">
                    <td className="px-4 py-3 text-sm font-medium">{p.name}</td>
                    <td className="px-4 py-3 text-sm">{p.bandwidthMbps} Mbps</td>
                    <td className="px-4 py-3 text-sm font-mono">{p.mikrotikProfile || '-'}</td>
                    <td className="px-4 py-3 text-sm">{p.monthlyPrice}</td>
                    <td className="px-4 py-3 text-sm">{p._count ? p._count.subscribers : 0}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEditPkg(p)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Edit</button>
                        <button onClick={() => deletePkg(p)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {subForm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 max-w-2xl w-full max-h-[92vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">{subId ? 'Edit Subscriber' : 'New Subscriber'}</h3>
            {formError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{formError}</div>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input className={INPUT} placeholder="Full name *" value={subForm.name} onChange={(e) => setS('name', e.target.value)} />
              <input className={INPUT} placeholder="Phone *" value={subForm.phone} onChange={(e) => setS('phone', e.target.value)} />
              <input className={INPUT} placeholder="Email" value={subForm.email} onChange={(e) => setS('email', e.target.value)} />
              <select className={INPUT} value={subForm.packageId} onChange={(e) => setS('packageId', e.target.value)}>
                <option value="">-- Package * --</option>
                {packages.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.bandwidthMbps} Mbps, {p.monthlyPrice})</option>)}
              </select>
              <input className={INPUT + ' md:col-span-2'} placeholder="Address" value={subForm.address} onChange={(e) => setS('address', e.target.value)} />
              <select className={INPUT} value={subForm.routerId} onChange={(e) => setS('routerId', e.target.value)}>
                <option value="">-- Router (optional) --</option>
                {routers.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.ipAddress})</option>)}
              </select>
              <input className={INPUT} placeholder="Zone" value={subForm.zone} onChange={(e) => setS('zone', e.target.value)} />
              <input className={INPUT} placeholder="Sub-zone" value={subForm.subZone} onChange={(e) => setS('subZone', e.target.value)} />
              <input className={INPUT} placeholder="PPPoE username" value={subForm.pppoeUsername} onChange={(e) => setS('pppoeUsername', e.target.value)} />
              <input className={INPUT} type="password" placeholder={subId && subForm.hasPassword ? 'PPPoE password (leave blank to keep)' : 'PPPoE password'} value={subForm.pppoePassword} onChange={(e) => setS('pppoePassword', e.target.value)} />
              <input className={INPUT} placeholder="Static IP" value={subForm.staticIp} onChange={(e) => setS('staticIp', e.target.value)} />
              <input className={INPUT} placeholder="ONU MAC" value={subForm.onuMac} onChange={(e) => setS('onuMac', e.target.value)} />
              <input className={INPUT} placeholder="OLT port (e.g. 0/1/3)" value={subForm.oltPort} onChange={(e) => setS('oltPort', e.target.value)} />
              <input className={INPUT} type="number" min={1} max={28} placeholder="Billing day (1-28)" value={subForm.billingDay} onChange={(e) => setS('billingDay', e.target.value)} />
              <input className={INPUT} placeholder="GPS latitude" value={subForm.gpsLat} onChange={(e) => setS('gpsLat', e.target.value)} />
              <input className={INPUT} placeholder="GPS longitude" value={subForm.gpsLng} onChange={(e) => setS('gpsLng', e.target.value)} />
              <select className={INPUT} value={subForm.status} onChange={(e) => setS('status', e.target.value)}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={saveSub} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
              <button onClick={() => setSubForm(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {pkgForm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">{pkgId ? 'Edit Package' : 'New Package'}</h3>
            {formError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{formError}</div>}
            <div className="space-y-3">
              <input className={INPUT} placeholder="Package name * (e.g. Home 10 Mbps)" value={pkgForm.name} onChange={(e) => setP('name', e.target.value)} />
              <input className={INPUT} type="number" min={1} placeholder="Speed in Mbps *" value={pkgForm.bandwidthMbps} onChange={(e) => setP('bandwidthMbps', e.target.value)} />
              <input className={INPUT} placeholder="MikroTik PPP profile (e.g. 10M)" value={pkgForm.mikrotikProfile} onChange={(e) => setP('mikrotikProfile', e.target.value)} />
              <input className={INPUT} type="number" min={0} placeholder="Monthly price *" value={pkgForm.monthlyPrice} onChange={(e) => setP('monthlyPrice', e.target.value)} />
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={savePkg} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
              <button onClick={() => setPkgForm(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
