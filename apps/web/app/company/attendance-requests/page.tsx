'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../components/hrApi';

const TABS = ['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const;
type Tab = (typeof TABS)[number];

const STATUS_CLS: Record<string, string> = {
  PENDING: 'bg-yellow-500/20 text-yellow-400',
  APPROVED: 'bg-green-500/20 text-green-400',
  REJECTED: 'bg-red-500/20 text-red-400',
  CANCELLED: 'bg-slate-500/20 text-slate-400',
};

export default function AttendanceRequestsPage() {
  const [tab, setTab] = useState<Tab>('PENDING');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      const d = await api('/attendance-requests' + (tab === 'ALL' ? '' : '?status=' + tab));
      setItems(Array.isArray(d) ? d : []);
      setErr('');
    } catch (e: any) {
      setItems([]);
      setErr(e.message || 'Failed to load requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    load();
  }, [tab]);

  const approve = async (r: any) => {
    if (!confirm('Approve this request? The day ' + r.date + ' will be set to Present with the requested times.')) return;
    setErr(''); setMsg(''); setBusyId(r.id);
    try {
      await api('/attendance-requests/' + r.id + '/approve', { method: 'PATCH', body: JSON.stringify({}) });
      setMsg('Approved. Attendance updated for ' + r.userName + ' (' + r.date + ').');
      await load();
    } catch (e: any) {
      setErr(e.message || 'Failed to approve');
    } finally {
      setBusyId('');
    }
  };

  const reject = async (r: any) => {
    const note = prompt('Reason for rejection:');
    if (!note) return;
    setErr(''); setMsg(''); setBusyId(r.id);
    try {
      await api('/attendance-requests/' + r.id + '/reject', { method: 'PATCH', body: JSON.stringify({ note }) });
      setMsg('Request rejected.');
      await load();
    } catch (e: any) {
      setErr(e.message || 'Failed to reject');
    } finally {
      setBusyId('');
    }
  };

  const tabCls = (x: string) =>
    'px-4 py-2 rounded-lg text-sm font-semibold ' + (tab === x ? 'bg-blue-600' : 'bg-slate-800 border border-slate-700 hover:bg-slate-700');

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Attendance Requests</h2>
        <p className="text-slate-400 text-sm mt-1">Employees ask to fix a missed check-in or check-out. Approving sets that day to Present.</p>
        <a href="/company/attendance" className="text-xs text-blue-400 hover:text-blue-300">You can also edit attendance directly: Attendance &rarr; Daily Report &rarr; Edit</a>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map((x) => (
          <button key={x} onClick={() => setTab(x)} className={tabCls(x)}>{x === 'ALL' ? 'All' : x.charAt(0) + x.slice(1).toLowerCase()}</button>
        ))}
      </div>

      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : items.length === 0 ? (
        <p className="text-slate-400">No requests found.</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Check-in</th>
                <th className="px-4 py-3">Check-out</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-sm">{r.userName}<p className="text-xs text-slate-500">{r.userEmail}</p></td>
                  <td className="px-4 py-3 text-sm">{r.date}</td>
                  <td className="px-4 py-3 text-sm">{r.requestedClockIn || '-'}</td>
                  <td className="px-4 py-3 text-sm">{r.requestedClockOut || '-'}</td>
                  <td className="px-4 py-3 text-sm text-slate-300 max-w-xs break-words">{r.reason}</td>
                  <td className="px-4 py-3">
                    <span className={'px-2 py-1 rounded text-xs font-semibold ' + (STATUS_CLS[r.status] || '')}>{r.status}</span>
                    {r.reviewNote && <p className="text-xs text-red-400 mt-1">{r.reviewNote}</p>}
                  </td>
                  <td className="px-4 py-3">
                    {r.status === 'PENDING' && (
                      <div className="flex gap-2">
                        <button disabled={busyId === r.id} onClick={() => approve(r)} className="px-3 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold disabled:opacity-50">Approve</button>
                        <button disabled={busyId === r.id} onClick={() => reject(r)} className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold disabled:opacity-50">Reject</button>
                      </div>
                    )}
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