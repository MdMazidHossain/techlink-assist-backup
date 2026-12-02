'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../components/hrApi';

export default function LeaveApprovalsPage() {
  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [types, setTypes] = useState<any[]>([]);
  const [expandedReasons, setExpandedReasons] = useState<Record<string, boolean>>({});

  const fetchLeaves = async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (typeFilter) qs.set('leaveType', typeFilter);
      const q = qs.toString();
      const data = await api('/leave' + (q ? '?' + q : ''));
      setLeaves(Array.isArray(data) ? data : []);
      setError('');
    } catch (e: any) {
      setLeaves([]);
      setError(e.message || 'Failed to load leave requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api('/leave-policy/types').then((t: any) => setTypes(Array.isArray(t) ? t : [])).catch(() => setTypes([]));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { fetchLeaves(); }, 300);
    const iv = setInterval(() => { if (!document.hidden) fetchLeaves(); }, 30000);
    return () => { clearTimeout(t); clearInterval(iv); };
  }, [search, statusFilter, typeFilter]);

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

  const supCap = (s: string) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : '-');

  const supStyle = (s: string) => {
    if (s === 'APPROVED') return 'bg-green-500/20 text-green-400';
    if (s === 'REJECTED') return 'bg-red-500/20 text-red-400';
    if (s === 'PENDING') return 'bg-yellow-500/20 text-yellow-400';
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
          <h2 className="text-2xl md:text-3xl font-bold">Leave Approvals</h2>
          <p className="text-slate-400 text-sm mt-1">
            {pendingCount > 0 ? <span className="text-yellow-400">{pendingCount} pending approval</span> : 'All caught up'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-center mb-4">
        <div className="relative">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or leave type..." className="px-3 py-2 pr-9 bg-slate-900 border border-slate-700 rounded-lg text-sm w-72" />
          {search && (
            <button onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-lg leading-none">&times;</button>
          )}
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm">
          <option value="">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm">
          <option value="">All Leave Types</option>
          {types.map((t: any) => <option key={t.leaveType} value={t.leaveType}>{t.name}</option>)}
        </select>
        {(search || statusFilter || typeFilter) && (
          <button onClick={() => { setSearch(''); setStatusFilter(''); setTypeFilter(''); }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold">Clear</button>
        )}
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

      {loading ? <p className="text-slate-400">Loading...</p> : leaves.length === 0 ? (
        <p className="text-slate-400">{search.trim() || statusFilter || typeFilter ? 'No results found.' : 'No leave requests yet.'}</p>
      ) : (
        <>
        <div className="hidden md:block bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3">Employee</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Dates</th>
                <th className="px-6 py-3">Days</th>
                <th className="px-6 py-3">Balance</th>
                <th className="px-6 py-3">Supervisor</th>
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
                  <td className="px-6 py-4 text-sm">{leave.isHalfDay ? '0.5 day (half-day)' : (leave.workingDays !== undefined ? leave.workingDays : calculateDays(leave.startDate, leave.endDate)) + ' days'}</td>
                  <td className="px-6 py-4 text-sm">
                    {leave.balance ? (
                      <span className={leave.balance.allocated > 0 && leave.balance.remaining <= 0 ? 'text-red-400' : 'text-slate-300'}>
                        {leave.balance.allocated === 0 ? 'No limit set' : leave.balance.remaining + ' left of ' + leave.balance.allocated}
                      </span>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm">
                    {leave.supervisor ? (
                      <div>
                        <p className="text-slate-300">{leave.supervisor.name}</p>
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${supStyle(leave.supervisorStatus)}`}>Supervisor: {supCap(leave.supervisorStatus)}</span>
                        {leave.supervisorNote && <p className="text-xs text-slate-500 mt-1 break-words max-w-[160px]">{leave.supervisorNote}</p>}
                      </div>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm align-top">
                    {leave.reason ? (
                      <div className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 w-56 max-w-xs">
                        <p
                          className="text-slate-300 break-words whitespace-pre-wrap"
                          style={expandedReasons[leave.id] ? undefined : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                        >
                          {leave.reason}
                        </p>
                        {String(leave.reason).length > 60 && (
                          <button
                            onClick={() => setExpandedReasons((p) => ({ ...p, [leave.id]: !p[leave.id] }))}
                            className="mt-1 text-xs text-blue-400 hover:text-blue-300"
                          >
                            {expandedReasons[leave.id] ? 'Show less' : 'Show more'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-500">-</span>
                    )}
                  </td>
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
        <div className="md:hidden space-y-3">
          {leaves.map((leave) => (
            <div key={leave.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex justify-between items-start gap-3 mb-2">
                <div className="min-w-0">
                  <p className="font-semibold break-all">{leave.userEmail}</p>
                  <p className="text-xs text-slate-400">{leave.leaveTypeName || leave.leaveType}</p>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ${getStatusStyle(leave.status)}`}>{leave.status}</span>
              </div>
              <p className="text-sm text-slate-300">
                {new Date(leave.startDate).toLocaleDateString()} to {new Date(leave.endDate).toLocaleDateString()} ({calculateDays(leave.startDate, leave.endDate)} days)
              </p>
              {leave.balance && (
                <p className={'text-xs mt-1 ' + (leave.balance.allocated > 0 && leave.balance.remaining <= 0 ? 'text-red-400' : 'text-slate-400')}>
                  {leave.balance.allocated === 0 ? 'No limit set' : leave.balance.remaining + ' left of ' + leave.balance.allocated}
                </p>
              )}
              {leave.supervisor && (
                <p className="text-xs text-slate-400 mt-2">Supervisor: {leave.supervisor.name} - <span className={`px-2 py-0.5 rounded font-semibold ${supStyle(leave.supervisorStatus)}`}>{supCap(leave.supervisorStatus)}</span></p>
              )}
              {leave.reason && (
                <div className="mt-2 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2">
                  <p className="text-xs text-slate-500 mb-1">Reason</p>
                  <p
                    className="text-sm text-slate-300 break-words whitespace-pre-wrap"
                    style={expandedReasons[leave.id] ? undefined : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                  >
                    {leave.reason}
                  </p>
                  {String(leave.reason).length > 60 && (
                    <button
                      onClick={() => setExpandedReasons((p) => ({ ...p, [leave.id]: !p[leave.id] }))}
                      className="mt-1 text-xs text-blue-400 hover:text-blue-300"
                    >
                      {expandedReasons[leave.id] ? 'Show less' : 'Show more'}
                    </button>
                  )}
                </div>
              )}
              {leave.status === 'PENDING' && (
                <div className="flex gap-2 mt-3">
                  <button onClick={() => approve(leave.id)} className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-500 rounded text-sm font-semibold">Approve</button>
                  <button onClick={() => reject(leave.id)} className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-semibold">Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </>
      )}
    </div>
  );
}