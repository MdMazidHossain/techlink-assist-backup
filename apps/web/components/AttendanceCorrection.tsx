'use client';
import { useEffect, useState } from 'react';
import { api, todayString } from './hrApi';

const STATUS_CLS: Record<string, string> = {
  PENDING: 'bg-yellow-500/20 text-yellow-400',
  APPROVED: 'bg-green-500/20 text-green-400',
  REJECTED: 'bg-red-500/20 text-red-400',
  CANCELLED: 'bg-slate-500/20 text-slate-400',
};

export default function AttendanceCorrection() {
  const [items, setItems] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ date: todayString(), clockIn: '', clockOut: '', reason: '' });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      const d = await api('/attendance-requests/my');
      setItems(Array.isArray(d) ? d : []);
    } catch (e: any) {
      setItems([]);
    }
  };

  useEffect(() => { load(); }, []);

  const submit = async () => {
    setErr('');
    if (!form.clockIn && !form.clockOut) { setErr('Enter the correct check-in time, check-out time, or both'); return; }
    if (!form.reason.trim()) { setErr('Please write a reason'); return; }
    setSaving(true);
    try {
      await api('/attendance-requests', {
        method: 'POST',
        body: JSON.stringify({
          date: form.date,
          clockIn: form.clockIn || null,
          clockOut: form.clockOut || null,
          reason: form.reason.trim(),
        }),
      });
      setMsg('Request sent. Your admin will review it.');
      setOpen(false);
      setForm({ date: todayString(), clockIn: '', clockOut: '', reason: '' });
      await load();
    } catch (e: any) {
      setErr(e.message || 'Failed to send request');
    } finally {
      setSaving(false);
    }
  };

  const cancel = async (id: string) => {
    if (!confirm('Cancel this request?')) return;
    try {
      await api('/attendance-requests/' + id + '/cancel', { method: 'PATCH', body: JSON.stringify({}) });
      await load();
    } catch (e: any) {
      setErr(e.message || 'Failed to cancel');
    }
  };

  const inputCls = 'w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg';

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 mb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-semibold">Missed check-in or check-out?</h4>
          <p className="text-xs text-slate-400">Send a correction request. Your admin will approve or reject it.</p>
        </div>
        <button onClick={() => { setErr(''); setMsg(''); setOpen(true); }} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold">Request Correction</button>
      </div>

      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mt-3 text-sm">{msg}</div>}
      {!open && err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mt-3 text-sm">{err}</div>}

      {items.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-3 py-2 text-xs">Date</th>
                <th className="px-3 py-2 text-xs">In</th>
                <th className="px-3 py-2 text-xs">Out</th>
                <th className="px-3 py-2 text-xs">Reason</th>
                <th className="px-3 py-2 text-xs">Status</th>
                <th className="px-3 py-2 text-xs"></th>
              </tr>
            </thead>
            <tbody>
              {items.slice(0, 10).map((r) => (
                <tr key={r.id} className="border-t border-slate-700">
                  <td className="px-3 py-2 text-sm">{r.date}</td>
                  <td className="px-3 py-2 text-sm">{r.requestedClockIn || '-'}</td>
                  <td className="px-3 py-2 text-sm">{r.requestedClockOut || '-'}</td>
                  <td className="px-3 py-2 text-sm text-slate-300 break-words">{r.reason}</td>
                  <td className="px-3 py-2">
                    <span className={'px-2 py-1 rounded text-xs font-semibold ' + (STATUS_CLS[r.status] || '')}>{r.status}</span>
                    {r.reviewNote && <p className="text-xs text-red-400 mt-1">{r.reviewNote}</p>}
                  </td>
                  <td className="px-3 py-2">
                    {r.status === 'PENDING' && <button onClick={() => cancel(r.id)} className="px-2 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs font-semibold">Cancel</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-1">Request Attendance Correction</h3>
            <p className="text-sm text-slate-400 mb-4">Enter the correct times for the day you missed.</p>

            {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}

            <label className="block text-sm font-medium mb-2">Date</label>
            <input type="date" max={todayString()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputCls + ' mb-4'} />

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-sm font-medium mb-2">Correct check-in</label>
                <input type="time" value={form.clockIn} onChange={(e) => setForm({ ...form, clockIn: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Correct check-out</label>
                <input type="time" value={form.clockOut} onChange={(e) => setForm({ ...form, clockOut: e.target.value })} className={inputCls} />
              </div>
            </div>

            <label className="block text-sm font-medium mb-2">Reason</label>
            <textarea rows={3} maxLength={300} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Why did you miss it?" className={inputCls + ' mb-5'} />

            <div className="flex gap-2">
              <button onClick={submit} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Sending...' : 'Send request'}</button>
              <button onClick={() => setOpen(false)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}