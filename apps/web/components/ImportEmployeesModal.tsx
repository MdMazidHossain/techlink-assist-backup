'use client';
import { useState } from 'react';
import { API_URL, getToken, downloadBlob } from './hrApi';

interface Issue { row: number; email: string; reason: string; }
interface Result {
  total: number;
  success: number;
  failedCount: number;
  duplicates: number;
  failed: Issue[];
  warnings: Issue[];
}

// quotes a CSV value and blocks Excel formula injection
function cell(v: any): string {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

export default function ImportEmployeesModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [commonPassword, setCommonPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);

  const upload = async () => {
    setError('');
    setResult(null);
    if (!file) { setError('Please choose a CSV file'); return; }
    if (commonPassword && commonPassword.length < 8) { setError('Common password must be at least 8 characters'); return; }
    const form = new FormData();
    form.append('file', file);
    form.append('commonPassword', commonPassword);
    setBusy(true);
    try {
      const res = await fetch(API_URL + '/users/import', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + getToken() },
        body: form,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const m = body?.message;
        setError(Array.isArray(m) ? m.join(', ') : m || 'Import failed (' + res.status + ')');
        return;
      }
      setResult(body);
    } catch {
      setError('Could not get a reply from the server. Check the employee list before trying again.');
    } finally {
      setBusy(false);
      onImported();
    }
  };

  const downloadErrors = () => {
    if (!result) return;
    const lines = [['Row', 'Email', 'Type', 'Reason']]
      .concat(result.failed.map((x) => [String(x.row), x.email, 'Failed', x.reason]))
      .concat(result.warnings.map((x) => [String(x.row), x.email, 'Warning', x.reason]))
      .map((r) => r.map(cell).join(','));
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'employee-import-errors.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-900 text-white border border-slate-700 rounded-xl p-5 md:p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold">Import Employees</h3>
          <button onClick={onClose} disabled={busy} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold disabled:opacity-50">Close</button>
        </div>

        <p className="text-sm font-semibold mb-2">1. Download the template and fill it</p>
        <button onClick={() => downloadBlob('/users/import-template', 'employee-import-template.csv')} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold mb-2">Download Template</button>
        <p className="text-xs text-slate-400 mb-5">
          firstName, lastName and email are required. role: EMPLOYEE (default), TECHNICIAN or COMPANY_ADMIN.
          supervisorEmail must already be in the supervisor list. In Excel, save as &quot;CSV UTF-8&quot;. Maximum 1000 rows per file.
        </p>

        <p className="text-sm font-semibold mb-2">2. Upload File (.csv)</p>
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(e) => { setFile(e.target.files?.[0] || null); setResult(null); setError(''); }}
          className="w-full text-sm bg-slate-800 border border-slate-700 rounded-lg p-2 mb-4"
        />

        <label className="block text-sm font-semibold mb-2">Common Password (used when the password column is empty)</label>
        <input
          type="password"
          autoComplete="new-password"
          value={commonPassword}
          onChange={(e) => setCommonPassword(e.target.value)}
          placeholder="At least 8 characters"
          className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg mb-4"
        />

        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

        <button onClick={upload} disabled={busy || !file} className="w-full px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
          {busy ? 'Importing... please wait' : 'Import'}
        </button>

        {result && (
          <div className="mt-5">
            <h4 className="text-lg font-semibold mb-3">Import Result</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
              <div className="bg-slate-800 rounded-lg p-3"><p className="text-xs text-slate-400">Total rows</p><p className="text-xl font-bold">{result.total}</p></div>
              <div className="bg-slate-800 rounded-lg p-3"><p className="text-xs text-slate-400">Success</p><p className="text-xl font-bold text-green-400">{result.success}</p></div>
              <div className="bg-slate-800 rounded-lg p-3"><p className="text-xs text-slate-400">Failed</p><p className="text-xl font-bold text-red-400">{result.failedCount}</p></div>
              <div className="bg-slate-800 rounded-lg p-3"><p className="text-xs text-slate-400">Duplicate email</p><p className="text-xl font-bold text-yellow-400">{result.duplicates}</p></div>
            </div>

            {(result.failed.length > 0 || result.warnings.length > 0) && (
              <>
                <div className="max-h-56 overflow-y-auto border border-slate-700 rounded-lg mb-3">
                  {result.failed.map((x) => (
                    <p key={'f' + x.row} className="text-xs text-red-400 px-3 py-2 border-b border-slate-700 break-words">Row {x.row} | {x.email || '-'} | {x.reason}</p>
                  ))}
                  {result.warnings.map((x) => (
                    <p key={'w' + x.row} className="text-xs text-yellow-400 px-3 py-2 border-b border-slate-700 break-words">Row {x.row} | {x.email} | {x.reason}</p>
                  ))}
                </div>
                <button onClick={downloadErrors} className="px-4 py-2 bg-orange-600 hover:bg-orange-500 rounded-lg text-sm font-semibold">Download Error Report</button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
