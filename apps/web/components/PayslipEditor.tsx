'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

const money = (n: any) => Number(n || 0).toFixed(2);
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

type Props = { slip?: any; onClose?: () => void; onSaved?: () => void };

export default function PayslipEditor({ slip, onClose, onSaved }: Props) {
  const [bonus, setBonus] = useState('0');
  const [hours, setHours] = useState('0');
  const [other, setOther] = useState('0');
  const [absence, setAbsence] = useState('0');
  const [late, setLate] = useState('0');
  const [half, setHalf] = useState('0');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slip) return;
    const l = Number(slip.lateDeduction || 0);
    const hd = Number(slip.halfDayDeduction || 0);
    const o = Number(slip.otherDeduction || 0);
    const a = Math.max(0, r2(Number(slip.deduction || 0) - l - hd - o));
    setBonus(String(slip.bonus || 0));
    setHours(String(slip.overtimeHours || 0));
    setOther(String(o));
    setAbsence(String(a));
    setLate(String(l));
    setHalf(String(hd));
    setReason('');
    setError('');
  }, [slip]);

  if (!slip) return null;

  const base = Number(slip.baseSalary || 0);
  const allow = Number(slip.totalAllowances || 0);
  const rate = Number(slip.overtimeRate || 0);
  const origLate = Number(slip.lateDeduction || 0);
  const origHalf = Number(slip.halfDayDeduction || 0);
  const origOther = Number(slip.otherDeduction || 0);
  const origAbsence = Math.max(0, r2(Number(slip.deduction || 0) - origLate - origHalf - origOther));

  const b = Number(bonus) || 0;
  const h = Number(hours) || 0;
  const o = Number(other) || 0;
  const a = Number(absence) || 0;
  const l = Number(late) || 0;
  const hd = Number(half) || 0;

  const absenceChanged = Math.abs(a - origAbsence) > 0.004;
  const lateChanged = Math.abs(l - origLate) > 0.004;
  const halfChanged = Math.abs(hd - origHalf) > 0.004;
  const deductionTouched = absenceChanged || lateChanged || halfChanged;

  const otPay = h * rate;
  const gross = base + allow + otPay + b;
  const ded = Math.min(gross, Math.max(0, a + l + hd + o));
  const net = gross - ded;

  const save = async () => {
    setError('');
    if (deductionTouched && !reason.trim()) {
      setError('Please write a reason for changing the deduction');
      return;
    }
    setSaving(true);
    try {
      await api('/payroll/' + slip.id + '/adjust', {
        method: 'PATCH',
        body: JSON.stringify({ bonus: Number(bonus), overtimeHours: Number(hours), otherDeduction: Number(other) }),
      });
      if (deductionTouched) {
        const body: any = { reason: reason.trim() };
        if (absenceChanged) body.absenceDeduction = a;
        if (lateChanged) body.lateDeduction = l;
        if (halfChanged) body.halfDayDeduction = hd;
        await api('/payroll/' + slip.id + '/deductions', { method: 'PATCH', body: JSON.stringify(body) });
      }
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
          <div className="flex justify-between"><span className="text-slate-400">Half days counted</span><span>{slip.halfDays || 0}</span></div>
        </div>

        <label className="block text-sm font-medium mb-2">Bonus</label>
        <input type="number" min={0} step="0.01" value={bonus} onChange={(e) => setBonus(e.target.value)} className={inputCls + ' mb-4'} />

        <label className="block text-sm font-medium mb-2">Overtime hours (rate {money(rate)} per hour)</label>
        <input type="number" min={0} step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className={inputCls + ' mb-4'} />

        <p className="text-sm font-semibold mb-2 mt-2">Deductions</p>
        <div className="grid grid-cols-1 gap-3 mb-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Absence / unpaid leave deduction</label>
            <input type="number" min={0} step="0.01" value={absence} onChange={(e) => setAbsence(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Late deduction</label>
            <input type="number" min={0} step="0.01" value={late} onChange={(e) => setLate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Half-day deduction</label>
            <input type="number" min={0} step="0.01" value={half} onChange={(e) => setHalf(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Extra deduction (manual)</label>
            <input type="number" min={0} step="0.01" value={other} onChange={(e) => setOther(e.target.value)} className={inputCls} />
          </div>
        </div>

        {deductionTouched && (
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Reason for changing deduction *</label>
            <textarea rows={2} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Example: Medical emergency, so late deduction waived off" className={inputCls} />
            <p className="text-xs text-slate-500 mt-1">Saved in the Audit Log. Your changed values are kept even if payroll is generated again.</p>
          </div>
        )}

        <div className="bg-emerald-500/10 border border-emerald-600/50 rounded-lg p-3 mb-5">
          <div className="flex justify-between text-sm text-slate-300 mb-1"><span>Total deduction</span><span>{money(ded)}</span></div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-slate-300">New net pay</span>
            <span className="text-xl font-bold text-green-400">{money(net)}</span>
          </div>
        </div>

        <div className="flex gap-2">
          <button onClick={save} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
          <button onClick={() => { if (onClose) onClose(); }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
        </div>
      </div>
    </div>
  );
}