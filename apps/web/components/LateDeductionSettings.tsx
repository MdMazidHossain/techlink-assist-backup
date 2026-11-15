'use client';
import { useEffect, useState } from 'react';

const SETTINGS_URL = '/api/attendance/settings';
const SAVE_METHOD = 'PUT';

type Form = {
  enableLateDeduction: boolean;
  lateDeductionType: string;
  lateDeductionAmount: string;
  lateGraceMinutes: string;
  lateLimitPerMonth: string;
};

const EMPTY: Form = {
  enableLateDeduction: false,
  lateDeductionType: 'PERCENT',
  lateDeductionAmount: '0',
  lateGraceMinutes: '0',
  lateLimitPerMonth: '0',
};

function hint(f: Form): string {
  const a = f.lateDeductionAmount || '0';
  const free = Number(f.lateLimitPerMonth) || 0;
  const base =
    f.lateDeductionType === 'DAYS' ? a + ' day(s) of salary'
    : f.lateDeductionType === 'FIXED' ? a + ' (fixed amount)'
    : a + '% of one day salary';
  return 'Each chargeable late day deducts ' + base + '.' + (free > 0 ? ' The first ' + free + ' late day(s) each month are free.' : '');
}

export default function LateDeductionSettings() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const headers = (): Record<string, string> => ({
    Authorization: 'Bearer ' + (localStorage.getItem('token') || ''),
    'Content-Type': 'application/json',
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(SETTINGS_URL, { headers: headers() });
        const d = await res.json();
        setForm({
          enableLateDeduction: d.enableLateDeduction === true,
          lateDeductionType: d.lateDeductionType || 'PERCENT',
          lateDeductionAmount: String(d.lateDeductionAmount ?? 0),
          lateGraceMinutes: String(d.lateGraceMinutes ?? 0),
          lateLimitPerMonth: String(d.lateLimitPerMonth ?? 0),
        });
      } catch {}
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(SETTINGS_URL, {
        method: SAVE_METHOD,
        headers: headers(),
        body: JSON.stringify({
          enableLateDeduction: form.enableLateDeduction,
          lateDeductionType: form.lateDeductionType,
          lateDeductionAmount: Number(form.lateDeductionAmount),
          lateGraceMinutes: Number(form.lateGraceMinutes),
          lateLimitPerMonth: Number(form.lateLimitPerMonth),
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(Array.isArray(j.message) ? j.message.join(', ') : j.message || 'Could not save');
      }
      setMsg({ ok: true, text: 'Late deduction rules saved.' });
    } catch (e: any) {
      setMsg({ ok: false, text: e.message || 'Could not save' });
    }
    setSaving(false);
    setTimeout(() => setMsg(null), 4000);
  };

  const inputCls = 'w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg disabled:opacity-50';
  const off = !form.enableLateDeduction;
  const set = (k: keyof Form, v: any) => setForm({ ...form, [k]: v });

  if (loading) return <div className="text-slate-400 text-sm">Loading...</div>;

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-3xl">
      <h3 className="text-xl font-semibold mb-1">Late Deduction (Salary)</h3>
      <p className="text-sm text-slate-400 mb-4">
        Choose how much salary is cut when an employee clocks in late. When this is ON, the older rule
        "late count becomes absent" is not used, so a late day is never charged twice.
      </p>

      {msg && (
        <div className={'p-3 rounded-lg mb-4 text-sm border ' + (msg.ok ? 'bg-green-500/20 border-green-500 text-green-400' : 'bg-red-500/20 border-red-500 text-red-400')}>
          {msg.text}
        </div>
      )}

      <label className="flex items-center gap-3 mb-5 cursor-pointer">
        <input type="checkbox" className="w-5 h-5" checked={form.enableLateDeduction} onChange={(e) => set('enableLateDeduction', e.target.checked)} />
        <span className="font-medium">Deduct salary for late attendance</span>
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-2">Deduction type</label>
          <select disabled={off} className={inputCls} value={form.lateDeductionType} onChange={(e) => set('lateDeductionType', e.target.value)}>
            <option value="PERCENT">Percent of one day salary</option>
            <option value="DAYS">Days of salary</option>
            <option value="FIXED">Fixed amount</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Amount per late day</label>
          <input disabled={off} type="number" min="0" step="0.01" className={inputCls} value={form.lateDeductionAmount} onChange={(e) => set('lateDeductionAmount', e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Ignore if late by up to (minutes)</label>
          <input disabled={off} type="number" min="0" max="600" className={inputCls} value={form.lateGraceMinutes} onChange={(e) => set('lateGraceMinutes', e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Free late days per month</label>
          <input disabled={off} type="number" min="0" max="31" className={inputCls} value={form.lateLimitPerMonth} onChange={(e) => set('lateLimitPerMonth', e.target.value)} />
        </div>
      </div>

      {!off && <p className="text-xs text-slate-400 mt-4">{hint(form)}</p>}

      <button onClick={save} disabled={saving} className="mt-5 px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg font-semibold">
        {saving ? 'Saving...' : 'Save'}
      </button>
    </div>
  );
}