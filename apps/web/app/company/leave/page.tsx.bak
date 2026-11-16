'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../components/hrApi';

export default function LeaveApprovalsPage() {
  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLeaves = async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      const data = await api('/leave');
      setLeaves(Array.isArray(data) ? data : []);
      setError('');
    } catch (e: any) {
      setLeaves([]);
      setError(e.message || 'Failed to load leave requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLeaves(); }, []);

  const approve = async (id: string) => {
    setError('');
    try {
      await api('/leave/' + id + '/approve', { method: 'PATCH' });
    } catch (e: any) {
      setError(e.message || 'Failed to approve');
    }
    fetchLeaves();
  };

  const reject = async (id: string) => {
    const reason = prompt('Rejection reason:');
    if (!reason) return;
    setError('');
    try {
      await api('/leave/' + id + '/reject', { method: 'PATCH', body: JSON.stringify({ reason }) });
    } catch (e: any) {
      setError(e.message || 'Failed to reject');
    }
    fetchLeaves();
  };

  const getStatusStyle = (s: string) => {
    if (s === 'PENDING') return 'bg-yellow-500/20 text-yellow-400';
    if (s === 'APPROVED') return 'bg-green-500/20 text-green-400';
    if (s === 'REJECTED') return 'bg-red-500/20 text-red-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  const calculateDays = (start: string, end: string) => {
    const s = new Date(start);
    const e = new Date(end);
    return Math.ceil((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  };

  const pendingCount = leaves.filter((l: any) => l.status === 'PENDING').length;

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-3xl font-bold">Leave Approvals</h2>
          <p className="text-slate-400 text-sm mt-1">
            {pendingCount > 0 ? <span className="text-yellow-400">{pendingCount} pending approval</span> : 'All caught up'}
          </p>
        </div>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

      {loading ? <p className="text-slate-400">Loading...</p> : leaves.length === 0 ? (
        <p className="text-slate-400">No leave requests yet.</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3">Employee</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Dates</th>
                <th className="px-6 py-3">Days</th>
                <th className="px-6 py-3">Balance</th>
                <th className="px-6 py-3">Reason</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((leave) => (
                <tr key={leave.id} className="border-t border-slate-700">
                  <td className="px-6 py-4 text-sm">{leave.userEmail}</td>
                  <td className="px-6 py-4 text-sm">{leave.leaveTypeName || leave.leaveType}</td>
                  <td className="px-6 py-4 text-sm">
                    {new Date(leave.startDate).toLocaleDateString()} to {new Date(leave.endDate).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-sm">{calculateDays(leave.startDate, leave.endDate)} days</td>
                  <td className="px-6 py-4 text-sm">
                    {leave.balance ? (
                      <span className={leave.balance.allocated > 0 && leave.balance.remaining <= 0 ? 'text-red-400' : 'text-slate-300'}>
                        {leave.balance.allocated === 0 ? 'No limit set' : leave.balance.remaining + ' left of ' + leave.balance.allocated}
                      </span>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-400 max-w-xs truncate">{leave.reason}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusStyle(leave.status)}`}>{leave.status}</span>
                  </td>
                  <td className="px-6 py-4">
                    {leave.status === 'PENDING' && (
                      <div className="flex gap-2">
                        <button onClick={() => approve(leave.id)} className="px-3 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold">Approve</button>
                        <button onClick={() => reject(leave.id)} className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Reject</button>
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