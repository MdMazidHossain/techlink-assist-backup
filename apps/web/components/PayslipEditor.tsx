'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

const money = (n: any) => Number(n || 0).toFixed(2);

type Props = { slip?: any; onClose?: () => void; onSaved?: () => void };

export default function PayslipEditor({ slip, onClose, onSaved }: Props) {
  const [bonus, setBonus] = useState('0');
  const [hours, setHours] = useState('0');
  const [other, setOther] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slip) return;
    setBonus(String(slip.bonus || 0));
    setHours(String(slip.overtimeHours || 0));
    setOther(String(slip.otherDeduction || 0));
    setError('');
  }, [slip]);

  if (!slip) return null;

  const base = Number(slip.baseSalary || 0);
  const allow = Number(slip.totalAllowances || 0);
  const rate = Number(slip.overtimeRate || 0);
  const oldOther = Number(slip.otherDeduction || 0);
  const lateDed = Number(slip.lateDeduction || 0);
  const halfDed = Number(slip.halfDayDeduction || 0);
  const absenceDed = Math.max(0, Number(slip.deduction || 0) - lateDed - halfDed - oldOther);

  const b = Number(bonus) || 0;
  const h = Number(hours) || 0;
  const o = Number(other) || 0;
  const otPay = h * rate;
  const gross = base + allow + otPay + b;
  const ded = Math.min(gross, Math.max(0, Number(slip.deduction || 0) - oldOther + o));
  const net = gross - ded;

  const save = async () => {
    setError('');
    setSaving(true);
    try {
      await api('/payroll/' + slip.id + '/adjust', {
        method: 'PATCH',
        body: JSON.stringify({ bonus: Number(bonus), overtimeHours: Number(hours), otherDeduction: Number(other) }),
      });
      if (onSaved) onSaved();
    } catch (e: any) {
      setError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg';

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto">
        <h3 className="text-xl font-bold mb-1">Edit salary slip</h3>
        <p className="text-sm text-slate-400 mb-4">{slip.userName} - {slip.month}</p>

        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

        <div className="bg-slate-900 border border-slate-700 rounded-lg p-3 mb-4 text-sm space-y-1">
          <div className="flex justify-between"><span className="text-slate-400">Base salary</span><span>{money(base)}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Allowances</span><span>{money(allow)}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Absence / unpaid leave deduction</span><span>{money(absenceDed)}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Late deduction</span><span>{money(lateDed)}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Half-day deduction ({slip.halfDays || 0})</span><span>{money(halfDed)}</span></div>
        </div>

        <label className="block text-sm font-medium mb-2">Bonus</label>
        <input type="number" min={0} step="0.01" value={bonus} onChange={(e) => setBonus(e.target.value)} className={inputCls + ' mb-4'} />

        <label className="block text-sm font-medium mb-2">Overtime hours (rate {money(rate)} per hour)</label>
        <input type="number" min={0} step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className={inputCls + ' mb-4'} />

        <label className="block text-sm font-medium mb-2">Extra deduction (manual)</label>
        <input type="number" min={0} step="0.01" value={other} onChange={(e) => setOther(e.target.value)} className={inputCls + ' mb-4'} />

        <div className="bg-emerald-500/10 border border-emerald-600/50 rounded-lg p-3 mb-5 flex justify-between items-center">
          <span className="text-sm text-slate-300">New net pay</span>
          <span className="text-xl font-bold text-green-400">{money(net)}</span>
        </div>

        <div className="flex gap-2">
          <button onClick={save} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
          <button onClick={() => { if (onClose) onClose(); }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
        </div>
      </div>
    </div>
  );
}