'use client';
import { useState } from 'react';
import { API_URL, getToken, downloadBlob } from './hrApi';

const INPUT = 'px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg w-full text-sm text-white';

export default function IspImportModal({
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
  const [file, setFile] = useState<File | null>(null);
  const [routerId, setRouterId] = useState('');
  const [defaultPackageId, setDefaultPackageId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<any>(null);

  const upload = async () => {
    setError('');
    setResult(null);
    if (!file) { setError('Please choose a CSV file'); return; }
    const form = new FormData();
    form.append('file', file);
    form.append('routerId', routerId);
    form.append('defaultPackageId', defaultPackageId);
    setBusy(true);
    try {
      const res = await fetch(API_URL + '/isp/import', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + getToken() },
        body: form,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const m = body && body.message;
        setError(Array.isArray(m) ? m.join(', ') : m || 'Import failed (' + res.status + ')');
        return;
      }
      setResult(body);
    } catch (e) {
      setError('Could not get a reply from the server. Check the subscriber list before trying again.');
    } finally {
      setBusy(false);
      onDone();
    }
  };

  const Box = ({ label, value, cls }: { label: string; value: any; cls?: string }) => (
    <div className="bg-slate-900 border border-slate-700 rounded-lg p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={'text-xl font-bold ' + (cls || '')}>{value}</p>
    </div>
  );

  const list = (items: any[], cls: string) => (
    <div className="max-h-40 overflow-y-auto border border-slate-700 rounded-lg mb-3">
      {items.map((x: any, i: number) => (
        <p key={i} className={'text-xs px-3 py-2 border-b border-slate-700 break-words ' + cls}>Row {x.row} | {x.name || '-'} | {x.reason}</p>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-800 text-white border border-slate-700 rounded-xl p-5 w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold">Bulk Import Subscribers (CSV)</h3>
          <button onClick={onClose} disabled={busy} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold disabled:opacity-50">Close</button>
        </div>

        <p className="text-sm font-semibold mb-2">1. Download the template and fill it</p>
        <button onClick={() => downloadBlob('/isp/import/template', 'subscriber-import-template.csv')} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold mb-2">Download Template</button>
        <p className="text-xs text-slate-400 mb-5">
          Columns: name, phone, address, area, packageName, pppoeUsername, pppoePassword, connectionType, billingDate.
          Only name and packageName are required. A package that does not exist is created automatically (price 0, edit it later).
          Empty password = random password. billingDate is 1 to 28. connectionType PPPOE creates the user on the router, other types are only saved.
          In Excel use Save As &quot;CSV UTF-8&quot;. Maximum 2000 rows.
        </p>

        <p className="text-sm font-semibold mb-2">2. Options</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Create PPPoE secret on this router (optional)</label>
            <select value={routerId} onChange={(e) => setRouterId(e.target.value)} className={INPUT} disabled={busy}>
              <option value="">-- Do not touch any router --</option>
              {routers.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.ipAddress}){r.simulation ? ' - Simulation' : ''}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Package for rows with an empty packageName (optional)</label>
            <select value={defaultPackageId} onChange={(e) => setDefaultPackageId(e.target.value)} className={INPUT} disabled={busy}>
              <option value="">-- None --</option>
              {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        </div>

        <p className="text-sm font-semibold mb-2">3. Upload File (.csv)</p>
        <input type="file" accept=".csv,text/csv" disabled={busy} onChange={(e) => { setFile(e.target.files && e.target.files[0] ? e.target.files[0] : null); setResult(null); setError(''); }} className="w-full text-sm bg-slate-900 border border-slate-700 rounded-lg p-2 mb-4" />

        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

        <button onClick={upload} disabled={busy || !file} className="w-full px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
          {busy ? 'Importing... please wait' : 'Import'}
        </button>

        {result && (
          <div className="mt-5">
            <h4 className="text-lg font-semibold mb-3">Import Summary</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
              <Box label="Total rows" value={result.total} />
              <Box label="Created" value={result.created} cls="text-green-400" />
              <Box label="Skipped / duplicate" value={result.skippedCount} cls="text-yellow-400" />
              <Box label="Failed" value={result.failedCount} cls={result.failedCount > 0 ? 'text-red-400' : ''} />
            </div>
            <p className="text-xs text-slate-400 mb-3">
              Created on MikroTik: {result.provisioned}{result.pushFailedCount > 0 ? ' | NOT created on MikroTik (router error, retry from the list): ' + result.pushFailedCount : ''}
              {result.simulatedCount > 0 ? ' | Simulated: ' + result.simulatedCount : ''}
              {result.packagesCreated && result.packagesCreated.length > 0 ? ' | New packages: ' + result.packagesCreated.join(', ') : ''}
            </p>
            {result.pushFailed && result.pushFailed.length > 0 && list(result.pushFailed, 'text-orange-400')}
            {result.failed && result.failed.length > 0 && list(result.failed, 'text-red-400')}
            {result.skipped && result.skipped.length > 0 && list(result.skipped, 'text-yellow-400')}
            {result.warnings && result.warnings.length > 0 && list(result.warnings, 'text-slate-300')}
          </div>
        )}
      </div>
    </div>
  );
}