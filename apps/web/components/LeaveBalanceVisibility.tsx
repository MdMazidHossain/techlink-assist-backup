'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

export default function LeaveBalanceVisibility() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = async () => {
    try {
      const d = await api('/leave-visibility');
      setRows(Array.isArray(d) ? d : []);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const toggle = async (r: any) => {
    setBusyId(r.userId);
    setError('');
    try {
      await api('/leave-visibility/' + r.userId, { method: 'PUT', body: JSON.stringify({ canViewLeaveBalance: !r.canViewLeaveBalance }) });
      setRows((prev) => prev.map((x) => (x.userId === r.userId ? { ...x, canViewLeaveBalance: !r.canViewLeaveBalance } : x)));
    } catch (e: any) {
      setError(e.message || 'Failed to save');
    } finally {
      setBusyId('');
    }
  };

  const setAll = async (value: boolean) => {
    setBulkBusy(true);
    setError('');
    try {
      await api('/leave-visibility/all', { method: 'PUT', body: JSON.stringify({ value }) });
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to save');
    } finally {
      setBulkBusy(false);
    }
  };

  const filtered = rows.filter((r) => (r.name + ' ' + r.email).toLowerCase().includes(search.trim().toLowerCase()));
  const enabled = rows.filter((r) => r.canViewLeaveBalance).length;

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-lg font-semibold">Leave balance visibility</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Choose which employees can see their own Allocated / Used / Remaining leave days. Leave requests are never blocked by the balance.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={bulkBusy} onClick={() => setAll(true)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-700 hover:bg-slate-700 disabled:opacity-50">Enable all</button>
          <button type="button" disabled={bulkBusy} onClick={() => setAll(false)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 border border-slate-700 hover:bg-slate-700 text-red-400 disabled:opacity-50">Disable all</button>
        </div>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

      <div className="flex flex-wrap items-center gap-3 mb-3">
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee..." className="flex-1 min-w-[180px] px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm" />
        <span className="text-xs text-slate-400">{enabled} of {rows.length} can see their balance</span>
      </div>

      {loading ? (
        <p className="text-slate-400 text-sm">Loading...</p>
      ) : filtered.length === 0 ? (
        <p className="text-slate-400 text-sm">No employees found.</p>
      ) : (
        <div className="rounded-lg border border-slate-700 divide-y divide-slate-700 max-h-96 overflow-y-auto">
          {filtered.map((r) => (
            <button
              type="button"
              key={r.userId}
              role="switch"
              aria-checked={r.canViewLeaveBalance}
              disabled={busyId === r.userId}
              onClick={() => toggle(r)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-slate-900 hover:bg-slate-800 text-left disabled:opacity-60"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium truncate">{r.name}</span>
                <span className="block text-xs text-slate-500 truncate">{r.email} | {r.role}</span>
              </span>
              <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${r.canViewLeaveBalance ? 'bg-blue-600' : 'bg-slate-600'}`}>
                <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${r.canViewLeaveBalance ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}