'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const emptyForm = () => ({
  name: '',
  workStartTime: '09:00',
  workEndTime: '18:00',
  gracePeriodMinutes: '15',
  weeklyOffDays: [5] as number[],
});

export default function ShiftManager() {
  const [shifts, setShifts] = useState<any[]>([]);
  const [form, setForm] = useState<any>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      const d = await api('/attendance/shifts');
      setShifts(Array.isArray(d) ? d : []);
    } catch (e: any) {
      setErr(e.message || 'Failed to load shifts');
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setErr(''); setMsg('');
  };

  const openEdit = (s: any) => {
    setEditingId(s.id);
    setForm({
      name: s.name,
      workStartTime: s.workStartTime,
      workEndTime: s.workEndTime,
      gracePeriodMinutes: String(s.gracePeriodMinutes),
      weeklyOffDays: Array.isArray(s.weeklyOffDays) ? s.weeklyOffDays : [],
    });
    setErr(''); setMsg('');
  };

  const toggleDay = (d: number) => {
    const has = form.weeklyOffDays.includes(d);
    setForm({ ...form, weeklyOffDays: has ? form.weeklyOffDays.filter((x: number) => x !== d) : [...form.weeklyOffDays, d] });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setMsg('');
    try {
      const body = JSON.stringify({
        name: form.name,
        workStartTime: form.workStartTime,
        workEndTime: form.workEndTime,
        gracePeriodMinutes: Number(form.gracePeriodMinutes),
        weeklyOffDays: form.weeklyOffDays,
      });
      if (editingId) {
        await api('/attendance/shifts/' + editingId, { method: 'PUT', body });
        setMsg('Shift updated');
      } else {
        await api('/attendance/shifts', { method: 'POST', body });
        setMsg('Shift created');
      }
      setForm(null);
      setEditingId(null);
      await load();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to save shift');
    }
  };

  const remove = async (s: any) => {
    if (!confirm('Delete shift "' + s.name + '"? Employees on this shift will go back to the default schedule.')) return;
    setErr(''); setMsg('');
    try {
      await api('/attendance/shifts/' + s.id, { method: 'DELETE' });
      setMsg('Shift deleted');
      await load();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to delete shift');
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold">Shifts</h3>
        <button onClick={openCreate} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm">+ New Shift</button>
      </div>

      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      {form && (
        <form onSubmit={save} className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mb-6 max-w-3xl">
          <h4 className="font-semibold mb-4">{editingId ? 'Edit Shift' : 'New Shift'}</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium mb-2">Shift name *</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="e.g. Morning Shift, Night Shift" className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Start time</label>
              <input type="time" value={form.workStartTime} onChange={(e) => setForm({ ...form, workStartTime: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">End time</label>
              <input type="time" value={form.workEndTime} onChange={(e) => setForm({ ...form, workEndTime: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
              {form.workEndTime <= form.workStartTime && <p className="text-xs text-purple-400 mt-1">End time is before start time, so this is a night shift (ends next morning).</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Grace period (minutes)</label>
              <input type="number" min={0} value={form.gracePeriodMinutes} onChange={(e) => setForm({ ...form, gracePeriodMinutes: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            </div>
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Weekly off days</label>
            <div className="flex flex-wrap gap-2">
              {DAY_NAMES.map((name, i) => (
                <label key={i} className="flex items-center gap-2 cursor-pointer bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                  <input type="checkbox" checked={form.weeklyOffDays.includes(i)} onChange={() => toggleDay(i)} className="w-4 h-4" />
                  {name}
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">{editingId ? 'Update' : 'Create'}</button>
            <button type="button" onClick={() => { setForm(null); setEditingId(null); }} className="px-6 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-700">
            <tr>
              <th className="px-4 py-3">Shift</th>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Grace</th>
              <th className="px-4 py-3">Weekly off</th>
              <th className="px-4 py-3">Employees</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shifts.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-slate-400 text-center">No shifts yet. Click New Shift.</td></tr>
            )}
            {shifts.map((s) => (
              <tr key={s.id} className="border-t border-slate-700">
                <td className="px-4 py-3 text-sm font-medium">
                  {s.name}
                  {s.workEndTime <= s.workStartTime && <span className="ml-2 px-2 py-0.5 rounded text-xs bg-purple-500/20 text-purple-400">Night</span>}
                </td>
                <td className="px-4 py-3 text-sm">{s.workStartTime} - {s.workEndTime}</td>
                <td className="px-4 py-3 text-sm">{s.gracePeriodMinutes} min</td>
                <td className="px-4 py-3 text-sm">{Array.isArray(s.weeklyOffDays) && s.weeklyOffDays.length > 0 ? s.weeklyOffDays.map((d: number) => DAY_NAMES[d]).join(', ') : 'None'}</td>
                <td className="px-4 py-3 text-sm">{s._count ? s._count.schedules : 0}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button onClick={() => openEdit(s)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Edit</button>
                    <button onClick={() => remove(s)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}