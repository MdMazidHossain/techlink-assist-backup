'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function EmployeeSchedules() {
  const [list, setList] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [rows, setRows] = useState<Record<string, any>>({});
  const [search, setSearch] = useState('');
  const [savingId, setSavingId] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      const [l, s] = await Promise.all([api('/attendance/schedules'), api('/attendance/shifts')]);
      const arr = Array.isArray(l) ? l : [];
      setList(arr);
      setShifts(Array.isArray(s) ? s : []);
      const next: Record<string, any> = {};
      arr.forEach((u: any) => {
        const c = u.custom || {};
        const isCustom = c.workStartTime != null || c.workEndTime != null || c.gracePeriodMinutes != null || c.weeklyOffDays != null;
        next[u.userId] = {
          shiftId: u.shiftId || '',
          custom: isCustom,
          workStartTime: c.workStartTime || u.effective.workStartTime,
          workEndTime: c.workEndTime || u.effective.workEndTime,
          gracePeriodMinutes: String(c.gracePeriodMinutes != null ? c.gracePeriodMinutes : u.effective.gracePeriodMinutes),
          weeklyOffDays: Array.isArray(c.weeklyOffDays) ? c.weeklyOffDays : u.effective.weeklyOffDays,
        };
      });
      setRows(next);
    } catch (e: any) {
      setErr(e.message || 'Failed to load');
    }
  };

  useEffect(() => { load(); }, []);

  const setRow = (id: string, patch: any) => {
    setRows({ ...rows, [id]: { ...rows[id], ...patch } });
  };

  const toggleDay = (id: string, d: number) => {
    const cur: number[] = rows[id].weeklyOffDays || [];
    setRow(id, { weeklyOffDays: cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d] });
  };

  const save = async (userId: string) => {
    setErr(''); setMsg(''); setSavingId(userId);
    const r = rows[userId];
    try {
      await api('/attendance/schedules/' + userId, {
        method: 'PUT',
        body: JSON.stringify({
          shiftId: r.shiftId || null,
          workStartTime: r.custom ? r.workStartTime : null,
          workEndTime: r.custom ? r.workEndTime : null,
          gracePeriodMinutes: r.custom ? Number(r.gracePeriodMinutes) : null,
          weeklyOffDays: r.custom ? r.weeklyOffDays : null,
        }),
      });
      setMsg('Schedule saved');
      await load();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to save');
    } finally {
      setSavingId('');
    }
  };

  const filtered = list.filter((u) => (u.name + ' ' + u.email).toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
        <h3 className="text-lg font-semibold">Employee Schedules</h3>
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee..." className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm" />
      </div>
      <p className="text-sm text-slate-400 mb-4">
        Pick a shift for each employee, or turn on Custom schedule to give one employee their own time and weekly off.
        Employees with no shift and no custom schedule follow the Default Settings.
      </p>

      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      <div className="space-y-3">
        {filtered.length === 0 && <p className="text-slate-400">No employees found.</p>}
        {filtered.map((u) => {
          const r = rows[u.userId];
          if (!r) return null;
          const eff = u.effective;
          return (
            <div key={u.userId} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex flex-wrap justify-between gap-3 mb-3">
                <div>
                  <p className="font-semibold">{u.name}</p>
                  <p className="text-xs text-slate-500">{u.designation || u.email}</p>
                </div>
                <div className="text-xs text-slate-400 text-right">
                  <p>Now: {eff.workStartTime} - {eff.workEndTime}{eff.isNight ? ' (night)' : ''}, grace {eff.gracePeriodMinutes} min</p>
                  <p>Off: {eff.weeklyOffDays.length > 0 ? eff.weeklyOffDays.map((d: number) => DAY_NAMES[d]).join(', ') : 'None'}{eff.shiftName ? ' | Shift: ' + eff.shiftName : ''}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select value={r.shiftId} onChange={(e) => setRow(u.userId, { shiftId: e.target.value })} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm">
                  <option value="">-- Default (no shift) --</option>
                  {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.workStartTime}-{s.workEndTime})</option>)}
                </select>
                <label className="flex items-center gap-2 cursor-pointer text-sm">
                  <input type="checkbox" checked={r.custom} onChange={(e) => setRow(u.userId, { custom: e.target.checked })} className="w-4 h-4" />
                  Custom schedule for this employee
                </label>
                <button onClick={() => save(u.userId)} disabled={savingId === u.userId} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg text-sm font-semibold disabled:opacity-50">
                  {savingId === u.userId ? 'Saving...' : 'Save'}
                </button>
              </div>

              {r.custom && (
                <div className="bg-slate-900 rounded-lg p-3 mt-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Start time</label>
                      <input type="time" value={r.workStartTime} onChange={(e) => setRow(u.userId, { workStartTime: e.target.value })} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">End time</label>
                      <input type="time" value={r.workEndTime} onChange={(e) => setRow(u.userId, { workEndTime: e.target.value })} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Grace (minutes)</label>
                      <input type="number" min={0} value={r.gracePeriodMinutes} onChange={(e) => setRow(u.userId, { gracePeriodMinutes: e.target.value })} className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm" />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {DAY_NAMES.map((name, i) => (
                      <label key={i} className="flex items-center gap-1 cursor-pointer bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs">
                        <input type="checkbox" checked={(r.weeklyOffDays || []).includes(i)} onChange={() => toggleDay(u.userId, i)} className="w-3 h-3" />
                        {name}
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 mt-2">Weekly off days are checked. If end time is before start time, it counts as a night shift.</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}