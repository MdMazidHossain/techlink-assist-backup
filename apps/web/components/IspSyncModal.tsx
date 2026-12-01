'use client';
/* TL_TWO_WAY_SYNC */
import { useState } from 'react';
import { api } from './hrApi';

const INPUT = 'px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg w-full text-sm text-white';
const AUTO_VALUE = '__AUTO__';

export default function IspSyncModal({
  packages,
  routers,
  onClose,
  onDone,
}: {
  packages: any[];
  routers: any[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [routerId, setRouterId] = useState<string>(routers.length === 1 ? routers[0].id : '');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [saveMapping, setSaveMapping] = useState(true);
  const [preview, setPreview] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const readRouter = async () => {
    setError('');
    setResult(null);
    setBusy('read');
    try {
      const d = await api('/isp/sync/preview', { method: 'POST', body: JSON.stringify({ routerId, mapping }) });
      setPreview(d);
    } catch (e: any) {
      setPreview(null);
      setError(e.message || 'Failed to read the router');
    } finally {
      setBusy('');
    }
  };

  const options: any[] = preview && Array.isArray(preview.packages) ? preview.packages : packages;
  const effective = (p: any): string => (Object.prototype.hasOwnProperty.call(mapping, p.profile) ? mapping[p.profile] : p.packageId);
  const willImport = preview ? preview.profiles.reduce((sum: number, p: any) => sum + (effective(p) ? p.count : 0), 0) : 0;
  const notMapped = preview ? preview.newCount - willImport : 0;

  const existingFor = (profile: string): any => {
    const key = String(profile).trim().toLowerCase();
    return options.find((k: any) => (k.mikrotikProfile && String(k.mikrotikProfile).trim().toLowerCase() === key) || String(k.name).trim().toLowerCase() === key) || null;
  };
  const autoHint = (p: any): string => {
    const ex = existingFor(p.profile);
    if (ex) return 'Uses the existing package "' + ex.name + '" (no new package is created)';
    return 'Creates package "' + p.profile + '" (about ' + (p.suggestedMbps || 10) + ' Mbps, price 0 - edit later)';
  };
  const optionLabel = (k: any): string =>
    k.name + (k.mikrotikProfile ? '  [' + k.mikrotikProfile + (k.pool ? ' | Pool: ' + k.pool : '') + ']' : '');

  const autoAll = () => {
    if (!preview) return;
    const m: Record<string, string> = { ...mapping };
    preview.profiles.forEach((p: any) => { if (!effective(p)) m[p.profile] = AUTO_VALUE; });
    setMapping(m);
  };

  const confirmSync = async () => {
    if (!window.confirm('Import ' + willImport + ' new customer(s) from the router?')) return;
    setError('');
    setBusy('confirm');
    try {
      const d = await api('/isp/sync/confirm', { method: 'POST', body: JSON.stringify({ routerId, mapping, saveMapping }) });
      setResult(d);
      setPreview(null);
      onDone();
    } catch (e: any) {
      setError(e.message || 'Import failed');
    } finally {
      setBusy('');
    }
  };

  const Box = ({ label, value, cls }: { label: string; value: any; cls?: string }) => (
    <div className="bg-slate-900 border border-slate-700 rounded-lg p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={'text-xl font-bold ' + (cls || '')}>{value}</p>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-800 text-white border border-slate-700 rounded-xl p-5 w-full max-w-3xl max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold">Sync Users from MikroTik</h3>
          <button onClick={onClose} disabled={busy !== ''} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold disabled:opacity-50">Close</button>
        </div>

        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

        {!result && (
          <div className="flex flex-wrap gap-2 mb-4">
            <select value={routerId} onChange={(e) => { setRouterId(e.target.value); setPreview(null); setMapping({}); }} className={INPUT + ' flex-1 min-w-[220px]'}>
              <option value="">-- Select router --</option>
              {routers.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.ipAddress}){r.simulation ? ' - Simulation' : ''}</option>)}
            </select>
            <button onClick={readRouter} disabled={!routerId || busy !== ''} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold disabled:opacity-50">
              {busy === 'read' ? 'Reading router...' : preview ? 'Read again' : 'Read from MikroTik'}
            </button>
          </div>
        )}

        {routers.length === 0 && <p className="text-yellow-300 text-sm mb-3">Add a router first (MikroTik Routers page).</p>}

        {preview && (
          <div>
            {preview.simulated && <p className="text-xs text-purple-300 mb-3">Simulation mode: these users are demo data.</p>}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
              <Box label="PPP users on router" value={preview.totalOnRouter} />
              <Box label="New (not in system)" value={preview.newCount} cls="text-green-400" />
              <Box label="Already in system" value={preview.duplicateCount} cls="text-yellow-400" />
              <Box label="No package chosen" value={notMapped} cls={notMapped > 0 ? 'text-red-400' : ''} />
            </div>
            {preview.otherServiceCount > 0 && <p className="text-xs text-slate-400 mb-3">{preview.otherServiceCount} secret(s) of other services (not PPPoE) are ignored.</p>}
            {preview.duplicateSample && preview.duplicateSample.length > 0 && (
              <p className="text-xs text-yellow-300/80 mb-3 break-words">
                Already in system (will be skipped): {preview.duplicateSample.join(', ')}{preview.duplicateCount > preview.duplicateSample.length ? ' ...' : ''}
              </p>
            )}

            {preview.profiles.length === 0 ? (
              <p className="text-slate-400 text-sm mb-4">Nothing new to import.</p>
            ) : (
              <>
                <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
                  <p className="text-sm font-semibold">Profile to Package mapping</p>
                  <button onClick={autoAll} className="px-3 py-1 bg-purple-600 hover:bg-purple-500 rounded-lg text-xs font-semibold">+ Auto-create for all unmapped profiles</button>
                </div>
                <div className="bg-slate-900 border border-slate-700 rounded-lg overflow-x-auto mb-3">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-700">
                      <tr>
                        <th className="px-3 py-2">MikroTik profile</th>
                        <th className="px-3 py-2">New users</th>
                        <th className="px-3 py-2">Goes to package</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.profiles.map((p: any) => (
                        <tr key={p.profile} className="border-t border-slate-700 align-top">
                          <td className="px-3 py-2 font-mono">
                            {p.profile}
                            {p.rateLimit ? <p className="text-xs text-slate-500 font-sans">rate limit: {p.rateLimit}</p> : null}
                            {p.pool ? <p className="text-xs text-slate-500 font-sans">IP pool: {p.pool}</p> : null}
                          </td>
                          <td className="px-3 py-2">{p.count}</td>
                          <td className="px-3 py-2">
                            <select
                              value={effective(p)}
                              onChange={(e) => setMapping({ ...mapping, [p.profile]: e.target.value })}
                              className={INPUT}
                            >
                              <option value="">-- Do not import --</option>
                              <option value={AUTO_VALUE}>+ Auto-create package from profile</option>
                              {options.map((k: any) => <option key={k.id} value={k.id}>{optionLabel(k)}</option>)}
                            </select>
                            {effective(p) === AUTO_VALUE && <p className="text-xs text-green-400 mt-1">{autoHint(p)}</p>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-300 mb-4">
                  <input type="checkbox" checked={saveMapping} onChange={(e) => setSaveMapping(e.target.checked)} />
                  Save this mapping into the package (MikroTik profile field, only when it is empty)
                </label>
              </>
            )}

            {preview.sample.length > 0 && (
              <>
                <p className="text-sm font-semibold mb-2">Import Preview (first {preview.sample.length} new users)</p>
                <div className="bg-slate-900 border border-slate-700 rounded-lg overflow-x-auto max-h-64 overflow-y-auto mb-4">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-700 sticky top-0">
                      <tr>
                        <th className="px-3 py-2">PPPoE user</th>
                        <th className="px-3 py-2">Name (comment)</th>
                        <th className="px-3 py-2">Profile</th>
                        <th className="px-3 py-2">Package</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.sample.map((s: any) => {
                        const pk = preview.profiles.find((p: any) => p.profile === s.profile);
                        const id = pk ? effective(pk) : '';
                        const pkg = options.find((k: any) => k.id === id);
                        const label = id === AUTO_VALUE ? '+ ' + s.profile + ' (auto)' : pkg ? pkg.name : 'not chosen';
                        const good = id === AUTO_VALUE || !!pkg;
                        return (
                          <tr key={s.name} className="border-t border-slate-700">
                            <td className="px-3 py-2 font-mono">{s.name}</td>
                            <td className="px-3 py-2">{s.comment || '-'}</td>
                            <td className="px-3 py-2 font-mono">{s.profile}</td>
                            <td className={'px-3 py-2 ' + (good ? '' : 'text-red-400')}>{label}</td>
                            <td className="px-3 py-2">{s.disabled ? 'SUSPENDED' : 'ACTIVE'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <button onClick={confirmSync} disabled={busy !== '' || willImport === 0} className="w-full px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
              {busy === 'confirm' ? 'Importing...' : 'Confirm - import ' + willImport + ' customer(s)'}
            </button>
            <p className="text-xs text-slate-500 mt-2">Each new customer gets an automatic ID like CUS-0001. The router is only read, nothing is changed on it. Packages are created in this system only.</p>
          </div>
        )}

        {result && (
          <div>
            <h4 className="text-lg font-semibold mb-3">Sync finished</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
              <Box label="Created" value={result.created} cls="text-green-400" />
              <Box label="Already in system" value={result.skippedDuplicates} cls="text-yellow-400" />
              <Box label="No package (skipped)" value={result.skippedUnmapped} />
              <Box label="Failed" value={result.failedCount} cls={result.failedCount > 0 ? 'text-red-400' : ''} />
            </div>
            {result.packagesCreated && result.packagesCreated.length > 0 && (
              <p className="text-xs text-green-400 mb-2 break-words">New packages created: {result.packagesCreated.join(', ')} (price is 0, edit it in the Packages tab)</p>
            )}
            {result.packagesReused && result.packagesReused.length > 0 && (
              <p className="text-xs text-slate-300 mb-2 break-words">Existing packages reused: {result.packagesReused.join(', ')}</p>
            )}
            {result.skippedDuplicateList && result.skippedDuplicateList.length > 0 && (
              <div className="max-h-32 overflow-y-auto border border-slate-700 rounded-lg mb-3">
                <p className="text-xs text-yellow-400 px-3 py-2 break-words">Skipped (PPPoE username already in the system): {result.skippedDuplicateList.join(', ')}</p>
              </div>
            )}
            {result.failed && result.failed.length > 0 && (
              <div className="max-h-48 overflow-y-auto border border-slate-700 rounded-lg mb-4">
                {result.failed.map((x: any, i: number) => (
                  <p key={i} className="text-xs text-red-400 px-3 py-2 border-b border-slate-700 break-words">{x.name} | {x.reason}</p>
                ))}
              </div>
            )}
            <button onClick={onClose} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">Close</button>
          </div>
        )}
      </div>
    </div>
  );
}