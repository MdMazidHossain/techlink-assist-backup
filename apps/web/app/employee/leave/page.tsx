'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../components/hrApi';

export default function LeavePage() {
  const [leaves, setLeaves] = useState<any[]>([]);
  const [types, setTypes] = useState<any[]>([]);
  const [balance, setBalance] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ leaveType: '', startDate: '', endDate: '', reason: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [halfDay, setHalfDay] = useState(false);
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [supervisorId, setSupervisorId] = useState('');
  const [noSupervisor, setNoSupervisor] = useState(false);

  useEffect(() => {
    if (halfDay) setFormData((f) => (f.endDate === f.startDate ? f : { ...f, endDate: f.startDate }));
  }, [halfDay, formData.startDate]);

  const load = async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      const [l, t, sv] = await Promise.all([
        api('/leave/my').catch(() => []),
        api('/leave-policy/types').catch(() => []),
        api('/users/me/supervisor').catch(() => null),
      ]);
      const list = Array.isArray(t) ? t : [];
      setLeaves(Array.isArray(l) ? l : []);
      setTypes(list);
      const mine = sv && sv.supervisor ? [sv.supervisor] : [];
      setSupervisors(mine);
      setSupervisorId(mine.length > 0 ? mine[0].id : '');
      setNoSupervisor(!!(sv && sv.hasSupervisors && !sv.supervisor));
      setFormData((f) => (f.leaveType || list.length === 0 ? f : { ...f, leaveType: list[0].leaveType }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); api('/leave/my-balance').then(setBalance).catch(() => setBalance(null)); }, []);

  useEffect(() => {
    if (!formData.startDate || !formData.endDate || new Date(formData.endDate) < new Date(formData.startDate)) {
      setPreview(null);
      return undefined;
    }
    let cancelled = false;
    setPreviewLoading(true);
    api('/leave/working-days?start=' + formData.startDate + '&end=' + formData.endDate)
      .then((d: any) => { if (!cancelled) setPreview(d); })
      .catch(() => { if (!cancelled) setPreview(null); })
      .finally(() => { if (!cancelled) setPreviewLoading(false); });
    return () => { cancelled = true; };
  }, [formData.startDate, formData.endDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (new Date(formData.endDate) < new Date(formData.startDate)) {
      setErrorMsg('End date must be after start date');
      return;
    }
    if (supervisors.length > 0 && !supervisorId) {
      setErrorMsg('Please select a supervisor');
      return;
    }

    setSubmitting(true);
    try {
      await api('/leave', { method: 'POST', body: JSON.stringify({ ...(halfDay ? { ...formData, endDate: formData.startDate, isHalfDay: true } : formData), supervisorId: supervisorId || undefined }) });
      setSuccessMsg('Leave request submitted!');
      setFormData({ leaveType: types.length > 0 ? types[0].leaveType : '', startDate: '', endDate: '', reason: '' });
      setShowForm(false);
      setHalfDay(false);
      setSupervisorId('');
      load();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to submit leave request');
    } finally {
      setSubmitting(false);
    }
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

  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">My Leave Requests</h2>
          <p className="text-slate-400 text-sm mt-1">Request time off from work</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">
          {showForm ? 'Cancel' : '+ Request Leave'}
        </button>
      </div>

      {errorMsg && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4">{errorMsg}</div>}
      {successMsg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4">{successMsg}</div>}

      {balance && balance.visible && (
        <div className="mb-6">
          <p className="text-sm text-slate-400 mb-2">My leave balance for {balance.year}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {balance.balances.filter((b: any) => b.allocated > 0 || b.used > 0).map((b: any) => (
              <div key={b.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
                <p className="text-sm font-semibold mb-3">{b.name}</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div><p className="text-[11px] text-slate-400">Allocated</p><p className="text-lg font-bold">{b.allocated}</p></div>
                  <div><p className="text-[11px] text-slate-400">Used</p><p className="text-lg font-bold text-yellow-400">{b.used}</p></div>
                  <div><p className="text-[11px] text-slate-400">Remaining</p><p className="text-lg font-bold text-green-400">{b.remaining}</p></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Leave Type *</label>
              <select value={formData.leaveType} onChange={(e) => setFormData({ ...formData, leaveType: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
                {types.length === 0 && <option value="">No leave types available</option>}
                {types.map((t) => (
                  <option key={t.leaveType} value={t.leaveType}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Start Date *</label>
              <input type="date" value={formData.startDate} onChange={(e) => setFormData({ ...formData, startDate: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">End Date *</label>
              <input type="date" disabled={halfDay} value={formData.endDate} onChange={(e) => setFormData({ ...formData, endDate: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            </div>
          </div>
          <div>
            {noSupervisor && (
              <div className="mb-4 bg-yellow-500/10 border border-yellow-500/50 rounded-lg p-3 text-sm text-yellow-400">
                No supervisor is assigned to you yet. Please ask your Company Admin to assign one before you request leave.
              </div>
            )}
            {supervisors.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">Select Supervisor *</label>
                <select value={supervisorId} onChange={(e) => setSupervisorId(e.target.value)} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
                  <option value="">-- Select Supervisor --</option>
                  {supervisors.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.email})</option>
                  ))}
                </select>
              </div>
            )}
<label className="flex items-center gap-2 mb-4 cursor-pointer text-sm"><input type="checkbox" checked={halfDay} onChange={(e) => setHalfDay(e.target.checked)} className="w-4 h-4" /> Half-day leave (0.5 day, one date only)</label>
            <label className="block text-sm font-medium mb-2">Reason *</label>
            <textarea value={formData.reason} onChange={(e) => setFormData({ ...formData, reason: e.target.value })} required rows={3} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" placeholder="Why do you need leave?" />
          </div>
          {formData.startDate && formData.endDate && (
            <div className="bg-blue-500/10 border border-blue-500/50 rounded-lg p-3">
              <p className="text-sm text-blue-400">Total: <strong>{previewLoading ? '...' : preview ? (halfDay ? 0.5 : preview.total) : '-'} day(s)</strong> <span className="text-xs text-slate-400">(working days)</span></p>
              {preview && !previewLoading && (preview.weeklyOffCount > 0 || preview.holidayCount > 0) && (
                <p className="text-xs text-slate-400 mt-1">
                  Calendar days {preview.calendarDays}
                  {preview.weeklyOffCount > 0 ? ' - weekly off ' + preview.weeklyOffCount : ''}
                  {preview.holidayCount > 0 ? ' - holidays ' + preview.holidayCount : ''}
                </p>
              )}
              {preview && !previewLoading && preview.total === 0 && (
                <p className="text-xs text-red-400 mt-1">These dates have no working days, so a leave request is not needed.</p>
              )}
            </div>
          )}
          <button type="submit" disabled={submitting || noSupervisor || !formData.leaveType || (!!preview && preview.total === 0)} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
            {submitting ? 'Submitting...' : 'Submit Leave Request'}
          </button>
        </form>
      )}

      {loading ? <p className="text-slate-400">Loading...</p> : leaves.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400 mb-2">No leave requests yet.</p>
          <p className="text-sm text-slate-500">Click "Request Leave" to submit your first leave request.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {leaves.map((leave) => (
            <div key={leave.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="font-semibold">{leave.leaveTypeName || leave.leaveType}{leave.isHalfDay ? ' (Half-day)' : ''}</h3>
                  <p className="text-sm text-slate-400">
                    {new Date(leave.startDate).toLocaleDateString()} to {new Date(leave.endDate).toLocaleDateString()}
                    {' '}({leave.workingDays !== undefined ? leave.workingDays : calculateDays(leave.startDate, leave.endDate)} working days)
                  </p>
                </div>
                <span className={`px-3 py-1 rounded text-xs font-semibold ${getStatusStyle(leave.status)}`}>{leave.status}</span>
              </div>
              <p className="text-sm text-slate-300 mb-2">Reason: {leave.reason}</p>
              {leave.rejectionReason && <p className="text-xs text-red-400 mb-2">Rejected: {leave.rejectionReason}</p>}
              <p className="text-xs text-slate-500">Submitted: {new Date(leave.createdAt).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}