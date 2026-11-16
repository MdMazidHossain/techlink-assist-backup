'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

function ToggleRow({ checked, onChange, title, hint }: { checked: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-start justify-between gap-4 bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-left hover:border-slate-500 transition-colors"
    >
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-slate-500 mt-1">{hint}</span>
      </span>
      <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? 'bg-blue-600' : 'bg-slate-600'}`}>
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </span>
    </button>
  );
}

export default function AbsenceHalfDaySettings() {
  const [form, setForm] = useState<any>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api('/attendance/settings')
      .then((s: any) => {
        setForm({
          enableAbsenceDeduction: s.enableAbsenceDeduction !== false,
          forgiveMissedCheckIn: s.forgiveMissedCheckIn === true,
          enableHalfDay: s.enableHalfDay === true,
          halfDayHourThreshold: String(s.halfDayHourThreshold != null ? s.halfDayHourThreshold : 4),
        });
      })
      .catch((e: any) => setError(e.message || 'Failed to load settings'));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await api('/attendance/settings', {
        method: 'PUT',
        body: JSON.stringify({
          enableAbsenceDeduction: !!form.enableAbsenceDeduction,
          forgiveMissedCheckIn: !!form.forgiveMissedCheckIn,
          enableHalfDay: !!form.enableHalfDay,
          halfDayHourThreshold: Number(form.halfDayHourThreshold),
        }),
      });
      setSuccess('Rules saved');
    } catch (err: any) {
      setError(err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <p className="text-slate-400 mt-6">{error || 'Loading...'}</p>;

  return (
    <form onSubmit={save} className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-3xl mt-6">
      <h4 className="text-lg font-semibold mb-1">Absence and Half-Day Rules</h4>
      <p className="text-sm text-slate-400 mb-4">These rules are used when payroll is generated.</p>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {success && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{success}</div>}

      <div className="space-y-3 mb-5">
        <ToggleRow
          checked={!!form.enableAbsenceDeduction}
          onChange={(v) => setForm({ ...form, enableAbsenceDeduction: v })}
          title="Deduct salary for absent days"
          hint="When on, each absent day costs one day of salary. When off, absent days are not deducted. Approved unpaid leave is always deducted."
        />
        <ToggleRow
          checked={!!form.enableHalfDay}
          onChange={(v) => setForm({ ...form, enableHalfDay: v })}
          title="Enable Half-Day"
          hint="When on, a day with fewer worked hours than the limit below counts as a half day, and half a day of salary is deducted."
        />
        <ToggleRow
          checked={!!form.forgiveMissedCheckIn}
          onChange={(v) => setForm({ ...form, forgiveMissedCheckIn: v })}
          title="Forgive forgotten clock-out"
          hint="When on, a day with a clock-in but no clock-out counts as a full day. When off (and Half-Day is on), it counts as a half day. Today's open day is never penalised. A missing clock-in can be fixed from Attendance > Edit."
        />
      </div>

      {form.enableHalfDay && (
        <div className="mb-5 max-w-xs">
          <label className="block text-sm font-medium mb-2">Half-day if worked less than (hours)</label>
          <input
            type="number"
            min={0.5}
            max={24}
            step="0.5"
            value={form.halfDayHourThreshold}
            onChange={(e) => setForm({ ...form, halfDayHourThreshold: e.target.value })}
            required
            className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg"
          />
          <p className="text-xs text-slate-500 mt-1">Example: 4 means less than 4 hours of work = half day.</p>
        </div>
      )}

      <button type="submit" disabled={saving} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
        {saving ? 'Saving...' : 'Save rules'}
      </button>
    </form>
  );
}