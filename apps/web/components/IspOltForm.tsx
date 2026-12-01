'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

const INPUT = 'px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg w-full text-sm text-white';
const VENDORS = ['BDCOM', 'Huawei', 'ZTE', 'VSOL', 'C-Data', 'Generic/Custom'];
const OIDS: Array<[string, string]> = [
  ['status', 'ONU status OID'], ['rx', 'ONU Rx power (dBm) OID'], ['tx', 'ONU Tx power OID (optional)'],
  ['mac', 'ONU MAC OID (optional)'], ['serial', 'ONU serial OID (optional)'], ['name', 'ONU name OID (optional)'],
];
const INDEX_HELP: Record<string, string> = {
  'pon.onu': 'OID ends with PON.ONU',
  'board.pon.onu': 'OID ends with BOARD.PON.ONU',
  'ifindex': 'OID ends with the ONU interface number (ifIndex)',
  'ifindex.onu': 'OID ends with PON ifIndex.ONU',
  'cdata': 'OID ends with a packed device index',
};
const SCALE_HELP: Record<string, string> = {
  auto: 'Auto detect', '1': 'Value is already dBm', '0.1': 'Value x 0.1', '0.01': 'Value x 0.01', '0.001': 'Value x 0.001', zte: 'ZTE formula (value x 0.002 - 30)',
};

function Field({ label, children }: any) {
  return <label className="block"><span className="block text-xs text-slate-400 mb-1">{label}</span>{children}</label>;
}

export default function IspOltForm({ olt, routers, onClose, onSaved }: any) {
  const c = (olt && olt.customOids) || {};
  const known = olt && VENDORS.find((v) => v.toLowerCase() === String(olt.brand).toLowerCase());
  const [form, setForm] = useState<any>({
    name: olt ? olt.name : '', ipAddress: olt ? olt.ipAddress : '',
    brandSel: olt ? known || 'Other' : 'BDCOM', brandCustom: olt && !known ? olt.brand : '',
    oltModel: (olt && olt.oltModel) || '', totalPonPorts: olt ? String(olt.totalPonPorts) : '8',
    snmpPort: olt ? String(olt.snmpPort || 161) : '161', snmpCommunity: '',
    parentRouterId: (olt && olt.parentRouterId) || '', oidProfile: (olt && olt.oidProfile) || 'auto', simulation: !!(olt && olt.simulation),
    customOids: { status: c.status || '', rx: c.rx || '', tx: c.tx || '', mac: c.mac || '', serial: c.serial || '', name: c.name || '', index: c.index || 'pon.onu', rxScale: c.rxScale || 'auto', onlineValues: c.onlineValues || '1' },
  });
  const [meta, setMeta] = useState<any>({ profiles: [], indexModes: Object.keys(INDEX_HELP), rxScales: Object.keys(SCALE_HELP) });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api('/isp/olts/profiles').then(setMeta).catch((e: any) => setError(e.message || 'Failed to load OID profiles'));
  }, []);

  const set = (k: string, v: any) => setForm({ ...form, [k]: v });
  const setOid = (k: string, v: string) => setForm({ ...form, customOids: { ...form.customOids, [k]: v } });

  const save = async () => {
    setError('');
    setSaving(true);
    try {
      const { brandSel, brandCustom, snmpCommunity, ...rest } = form;
      const body: any = { ...rest, brand: brandSel === 'Other' ? brandCustom : brandSel };
      if (snmpCommunity) body.snmpCommunity = snmpCommunity;
      else if (!olt) body.snmpCommunity = 'public';
      await api(olt ? '/isp/olts/' + olt.id : '/isp/olts', { method: olt ? 'PATCH' : 'POST', body: JSON.stringify(body) });
      onSaved(olt ? 'OLT updated' : 'OLT added. Press "Poll" to read it.');
    } catch (e: any) {
      setError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-800 text-white border border-slate-700 rounded-xl p-5 max-w-2xl w-full max-h-[92vh] overflow-y-auto">
        <h3 className="text-xl font-bold mb-4">{olt ? 'Edit OLT' : 'Add OLT'}</h3>
        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="OLT name *"><input className={INPUT} value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="SNMP IP / host * (private IP allowed)"><input className={INPUT} placeholder="172.16.15.2" value={form.ipAddress} onChange={(e) => set('ipAddress', e.target.value)} /></Field>
          <Field label="Vendor *">
            <select className={INPUT} value={form.brandSel} onChange={(e) => set('brandSel', e.target.value)}>
              {VENDORS.map((b) => <option key={b} value={b}>{b}</option>)}
              <option value="Other">Other (type the name)</option>
            </select>
          </Field>
          {form.brandSel === 'Other' && <Field label="Vendor name *"><input className={INPUT} value={form.brandCustom} onChange={(e) => set('brandCustom', e.target.value)} /></Field>}
          <Field label="Model"><input className={INPUT} placeholder="e.g. P3310C" value={form.oltModel} onChange={(e) => set('oltModel', e.target.value)} /></Field>
          <Field label="Total PON ports"><input className={INPUT} type="number" min={1} max={256} value={form.totalPonPorts} onChange={(e) => set('totalPonPorts', e.target.value)} /></Field>
          <Field label="SNMP port"><input className={INPUT} type="number" min={1} max={65535} value={form.snmpPort} onChange={(e) => set('snmpPort', e.target.value)} /></Field>
          <Field label="SNMP v2c community"><input className={INPUT} type="password" autoComplete="new-password" placeholder={olt && olt.hasSnmp ? 'Saved (leave blank to keep)' : 'public'} value={form.snmpCommunity} onChange={(e) => set('snmpCommunity', e.target.value)} /></Field>
          <Field label="Parent MikroTik router">
            <select className={INPUT} value={form.parentRouterId} onChange={(e) => set('parentRouterId', e.target.value)}>
              <option value="">-- None --</option>
              {routers.map((r: any) => <option key={r.id} value={r.id}>{r.name} ({r.ipAddress})</option>)}
            </select>
          </Field>
          <Field label="OID profile">
            <select className={INPUT} value={form.oidProfile} onChange={(e) => set('oidProfile', e.target.value)}>
              <option value="auto">Auto probe (recommended)</option>
              {meta.profiles.map((p: any) => <option key={p.key} value={p.key}>{p.label}</option>)}
              <option value="custom">Custom OIDs only</option>
            </select>
          </Field>
        </div>
        {(!routers || routers.length === 0) && <p className="text-xs text-yellow-300 mt-2">No MikroTik router found. Add a router first (MikroTik Routers page), then choose it as the Parent Router.</p>}
        <p className="text-xs text-slate-500 mt-2">The parent router is used to ping the OLT. SNMP itself goes from the server, so the server needs a route (static route / VPN) to a private OLT IP.</p>
        <details className="mt-3 bg-slate-900 border border-slate-700 rounded-lg p-3" open={form.oidProfile === 'custom'}>
          <summary className="cursor-pointer text-sm font-semibold">Custom OIDs (optional, for any other model)</summary>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
            {OIDS.map(([k, label]) => <Field key={k} label={label}><input className={INPUT + ' font-mono'} placeholder="1.3.6.1.4.1..." value={form.customOids[k]} onChange={(e) => setOid(k, e.target.value)} /></Field>)}
            <Field label="OID index format">
              <select className={INPUT} value={form.customOids.index} onChange={(e) => setOid('index', e.target.value)}>
                {meta.indexModes.map((m: string) => <option key={m} value={m}>{INDEX_HELP[m] || m}</option>)}
              </select>
            </Field>
            <Field label="Rx / Tx value scale">
              <select className={INPUT} value={form.customOids.rxScale} onChange={(e) => setOid('rxScale', e.target.value)}>
                {meta.rxScales.map((m: string) => <option key={m} value={m}>{SCALE_HELP[m] || m}</option>)}
              </select>
            </Field>
            <Field label="Status values that mean ONLINE"><input className={INPUT} placeholder="1" value={form.customOids.onlineValues} onChange={(e) => setOid('onlineValues', e.target.value)} /></Field>
          </div>
        </details>
        <label className="flex items-center gap-2 text-sm text-slate-300 mt-3">
          <input type="checkbox" checked={form.simulation} onChange={(e) => set('simulation', e.target.checked)} />
          Simulation mode (demo PON / ONU / dBm data, no real OLT)
        </label>
        <div className="flex gap-2 mt-5">
          <button onClick={save} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
          <button onClick={onClose} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
        </div>
      </div>
    </div>
  );
}
