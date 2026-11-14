'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';
import LeaveBalanceVisibility from './LeaveBalanceVisibility';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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

export default function AttendanceSettings() {
  const [form, setForm] = useState<any>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api('/attendance/settings')
      .then((s: any) => {
        setForm({
          workStartTime: s.workStartTime,
          workEndTime: s.workEndTime,
          weeklyOffDays: Array.isArray(s.weeklyOffDays) ? s.weeklyOffDays : [5],
          gracePeriodMinutes: String(s.gracePeriodMinutes),
          lateCountForAbsent: String(s.lateCountForAbsent),
          defaultOvertimeRate: String(s.defaultOvertimeRate != null ? s.defaultOvertimeRate : 0),
          timezoneOffsetMinutes: String(s.timezoneOffsetMinutes),
          enableLeaveNotifications: s.enableLeaveNotifications !== false,
          allowEmployeeToViewPayslip: s.allowEmployeeToViewPayslip !== false,
        });
      })
      .catch((e: any) => setError(e.message || 'Failed to load settings'));
  }, []);

  const toggleDay = (d: number) => {
    const has = form.weeklyOffDays.includes(d);
    setForm({ ...form, weeklyOffDays: has ? form.weeklyOffDays.filter((x: number) => x !== d) : [...form.weeklyOffDays, d] });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await api('/attendance/settings', {
        method: 'PUT',
        body: JSON.stringify({
          workStartTime: form.workStartTime,
          workEndTime: form.workEndTime,
          weeklyOffDays: form.weeklyOffDays,
          gracePeriodMinutes: Number(form.gracePeriodMinutes),
          lateCountForAbsent: Number(form.lateCountForAbsent),
          defaultOvertimeRate: Number(form.defaultOvertimeRate),
          timezoneOffsetMinutes: Number(form.timezoneOffsetMinutes),
          enableLeaveNotifications: !!form.enableLeaveNotifications,
          allowEmployeeToViewPayslip: !!form.allowEmployeeToViewPayslip,
        }),
      });
      setSuccess('Settings saved');
    } catch (err: any) {
      setError(err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (!form) return <p className="text-slate-400">{error || 'Loading...'}</p>;

  return (
    <div className="space-y-6">
      <form onSubmit={save} className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-3xl">
        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
        {success && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{success}</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium mb-2">Office start time</label>
            <input type="time" value={form.workStartTime} onChange={(e) => setForm({ ...form, workStartTime: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Office end time</label>
            <input type="time" value={form.workEndTime} onChange={(e) => setForm({ ...form, workEndTime: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Grace period (minutes)</label>
            <input type="number" min={0} value={form.gracePeriodMinutes} onChange={(e) => setForm({ ...form, gracePeriodMinutes: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <p className="text-xs text-slate-500 mt-1">Clocking in after start time + grace period counts as Late.</p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Late days that count as 1 absent day</label>
            <input type="number" min={0} value={form.lateCountForAbsent} onChange={(e) => setForm({ ...form, lateCountForAbsent: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <p className="text-xs text-slate-500 mt-1">Example: 3 means every 3 late days = 1 absent day in payroll. Use 0 to turn this off.</p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Default overtime rate (per hour)</label>
            <input type="number" min={0} step="0.01" value={form.defaultOvertimeRate} onChange={(e) => setForm({ ...form, defaultOvertimeRate: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <p className="text-xs text-slate-500 mt-1">Used for employees who have no personal overtime rate (set in Payroll &gt; Salary Structure).</p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Time zone offset from UTC (minutes)</label>
            <input type="number" value={form.timezoneOffsetMinutes} onChange={(e) => setForm({ ...form, timezoneOffsetMinutes: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <p className="text-xs text-slate-500 mt-1">Bangladesh = 360 (UTC+6).</p>
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium mb-2">Weekly off days</label>
          <div className="flex flex-wrap gap-3">
            {DAY_NAMES.map((name, i) => (
              <label key={i} className="flex items-center gap-2 cursor-pointer bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                <input type="checkbox" checked={form.weeklyOffDays.includes(i)} onChange={() => toggleDay(i)} className="w-4 h-4" />
                {name}
              </label>
            ))}
          </div>
        </div>

        <div className="mb-6 space-y-3">
          <ToggleRow
            checked={!!form.enableLeaveNotifications}
            onChange={(v) => setForm({ ...form, enableLeaveNotifications: v })}
            title="Enable leave notifications"
            hint="When on, employees are notified when leave is approved or rejected, and reminded the day before their leave ends. When off, no leave notifications are sent."
          />
          <ToggleRow
            checked={!!form.allowEmployeeToViewPayslip}
            onChange={(v) => setForm({ ...form, allowEmployeeToViewPayslip: v })}
            title="Allow employees to view their payslips"
            hint="When off, the My Payslips page is hidden for everyone except Company Admins and people with the Manage Payroll permission. When on, an employee also needs the View My Payslips permission."
          />
        </div>

        <button type="submit" disabled={saving} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
          {saving ? 'Saving...' : 'Save settings'}
        </button>
      </form>

      <LeaveBalanceVisibility />
    </div>
  );
}