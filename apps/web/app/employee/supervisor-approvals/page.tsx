'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../components/hrApi';

function badge(s: string) {
  if (s === 'APPROVED') return 'bg-green-500/20 text-green-400';
  if (s === 'REJECTED') return 'bg-red-500/20 text-red-400';
  if (s === 'PENDING') return 'bg-yellow-500/20 text-yellow-400';
  return 'bg-slate-500/20 text-slate-400';
}

function ymd(d: any) {
  return new Date(d).toLocaleDateString();
}

export default function SupervisorApprovalsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      const d = await api('/supervisors/me/requests');
      setItems(Array.isArray(d) ? d : []);
      setError('');
    } catch (e: any) {
      setItems([]);
      setError(e.message || 'Failed to load leave requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, 30000);
    return () => clearInterval(iv);
  }, []);

  const approve = async (id: string) => {
    setError('');
    setBusyId(id);
    try {
      await api('/supervisors/me/requests/' + id + '/approve', { method: 'PATCH', body: JSON.stringify({}) });
    } catch (e: any) {
      setError(e.message || 'Failed to approve');
    }
    setBusyId('');
    load();
  };

  const reject = async (id: string) => {
    const note = prompt('Rejection reason:');
    if (!note || !note.trim()) return;
    setError('');
    setBusyId(id);
    try {
      await api('/supervisors/me/requests/' + id + '/reject', { method: 'PATCH', body: JSON.stringify({ note: note.trim() }) });
    } catch (e: any) {
      setError(e.message || 'Failed to reject');
    }
    setBusyId('');
    load();
  };

  const pending = items.filter((l) => l.supervisorStatus === 'PENDING' && l.status === 'PENDING').length;

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Leave Approvals (Supervisor)</h2>
        <p className="text-slate-400 text-sm mt-1">
          {pending > 0 ? <span className="text-yellow-400">{pending} waiting for your response</span> : 'All caught up'}
        </p>
        <p className="text-slate-500 text-xs mt-1">Your response is a formality. HR makes the final decision and can decide at any time.</p>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : items.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400">No leave requests were sent to you yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((l) => {
            const canAct = l.supervisorStatus === 'PENDING' && l.status === 'PENDING';
            return (
              <div key={l.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
                <div className="flex flex-wrap justify-between items-start gap-3 mb-2">
                  <div className="min-w-0">
                    <p className="font-semibold break-all">{l.userName || l.userEmail}</p>
                    <p className="text-xs text-slate-400 break-all">{l.userEmail}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={'px-2 py-1 rounded text-xs font-semibold ' + badge(l.supervisorStatus)}>You: {l.supervisorStatus}</span>
                    <span className={'px-2 py-1 rounded text-xs font-semibold ' + badge(l.status)}>HR: {l.status}</span>
                  </div>
                </div>
                <p className="text-sm text-white">{l.leaveTypeName || l.leaveType}{l.isHalfDay ? ' (Half-day)' : ''}</p>
                <p className="text-sm text-slate-300">
                  {ymd(l.startDate)} to {ymd(l.endDate)}
                  {l.workingDays !== undefined && (
                    <span className="ml-2 px-2 py-0.5 rounded bg-slate-700 text-xs font-semibold text-blue-300">
                      {l.isHalfDay ? '0.5 day' : l.workingDays + (l.workingDays === 1 ? ' working day' : ' working days')}
                    </span>
                  )}
                </p>
                {l.balance && (
                  <p className="text-xs mt-1">
                    <span className="text-slate-400">Balance: </span>
                    <span className={l.balance.allocated > 0 && l.balance.remaining <= 0 ? 'text-red-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                      {l.balance.allocated === 0 ? 'No limit set' : l.balance.remaining + ' left of ' + l.balance.allocated}
                    </span>
                  </p>
                )}
                {l.reason && <p className="text-sm text-slate-400 mt-2 break-words">Reason: {l.reason}</p>}
                {l.supervisorNote && <p className="text-xs text-slate-500 mt-1 break-words">Your note: {l.supervisorNote}</p>}
                {canAct && (
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => approve(l.id)} disabled={busyId === l.id} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded text-sm font-semibold text-white disabled:opacity-50">Approve</button>
                    <button onClick={() => reject(l.id)} disabled={busyId === l.id} className="px-4 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-semibold text-white disabled:opacity-50">Reject</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}