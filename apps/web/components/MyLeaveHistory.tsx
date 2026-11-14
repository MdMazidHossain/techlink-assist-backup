'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

function statusStyle(s: string) {
  if (s === 'PENDING') return 'bg-yellow-500/20 text-yellow-400';
  if (s === 'APPROVED') return 'bg-green-500/20 text-green-400';
  if (s === 'REJECTED') return 'bg-red-500/20 text-red-400';
  return 'bg-slate-500/20 text-slate-400';
}

function dayCount(start: string, end: string) {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  return Math.round((e - s) / 86400000) + 1;
}

export default function MyLeaveHistory() {
  const [leaves, setLeaves] = useState<any[]>([]);
  const [balance, setBalance] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [l, b] = await Promise.all([
          api('/leave/my'),
          api('/leave/my-balance').catch(() => null),
        ]);
        setLeaves(Array.isArray(l) ? l : []);
        setBalance(b);
      } catch (e: any) {
        setError(e.message || 'Failed to load leave history');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6">
      <h3 className="text-xl font-bold text-white mb-4">My Leave History</h3>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {loading && <p className="text-slate-400">Loading...</p>}

      {!loading && balance && balance.visible && (
        <div className="mb-6">
          <p className="text-sm text-slate-400 mb-2">Leave balance for {balance.year}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {balance.balances.map((b: any) => (
              <div key={b.id} className="bg-slate-900 border border-slate-700 rounded-lg p-3">
                <p className="text-sm font-semibold text-white mb-2">{b.name}</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div><p className="text-[11px] text-slate-400">Allocated</p><p className="text-lg font-bold text-white">{b.allocated}</p></div>
                  <div><p className="text-[11px] text-slate-400">Used</p><p className="text-lg font-bold text-yellow-400">{b.used}</p></div>
                  <div><p className="text-[11px] text-slate-400">Remaining</p><p className="text-lg font-bold text-green-400">{b.allocated === 0 ? '-' : b.remaining}</p></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && leaves.length === 0 && <p className="text-slate-400 text-sm">You have no leave records yet.</p>}

      {!loading && leaves.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3 text-white text-sm">Type</th>
                <th className="px-4 py-3 text-white text-sm">From</th>
                <th className="px-4 py-3 text-white text-sm">To</th>
                <th className="px-4 py-3 text-white text-sm">Days</th>
                <th className="px-4 py-3 text-white text-sm">Status</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((l) => (
                <tr key={l.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-sm text-white">{l.leaveTypeName || l.leaveType}</td>
                  <td className="px-4 py-3 text-sm text-slate-300">{new Date(l.startDate).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-sm text-slate-300">{new Date(l.endDate).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-sm text-slate-300">{dayCount(l.startDate, l.endDate)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${statusStyle(l.status)}`}>{l.status}</span>
                    {l.rejectionReason && <p className="text-xs text-red-400 mt-1">{l.rejectionReason}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}