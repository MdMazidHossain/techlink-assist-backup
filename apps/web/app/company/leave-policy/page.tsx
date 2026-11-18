'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../components/hrApi';
import SupervisorManager from '../../../components/SupervisorManager';

const EMPTY_FORM = {
  id: '',
  leaveType: '',
  isDefault: false,
  name: '',
  totalDays: '0',
  isPaid: true,
  isCarryForward: false,
  isActive: true,
  applyToBalances: true,
};

export default function LeavePolicyPage() {
  const [policies, setPolicies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState<any>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const data = await api('/leave-policy');
      setPolicies(Array.isArray(data) ? data : []);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load leave policies');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openNew = () => {
    setFormError('');
    setForm({ ...EMPTY_FORM });
  };

  const openEdit = (p: any) => {
    setFormError('');
    setForm({
      id: p.id,
      leaveType: p.leaveType,
      isDefault: p.isDefault,
      name: p.name,
      totalDays: String(p.totalDays),
      isPaid: p.isPaid,
      isCarryForward: p.isCarryForward,
      isActive: p.isActive,
      applyToBalances: true,
    });
  };

  const save = async () => {
    setFormError('');
    setSaving(true);
    try {
      const body: any = {
        name: form.name,
        totalDays: Number(form.totalDays),
        isPaid: form.isPaid,
        isCarryForward: form.isCarryForward,
      };
      if (form.id) {
        body.isActive = form.isActive;
        body.applyToBalances = form.applyToBalances;
        await api('/leave-policy/' + form.id, { method: 'PUT', body: JSON.stringify(body) });
        setSuccess('Leave type updated');
      } else {
        await api('/leave-policy', { method: 'POST', body: JSON.stringify(body) });
        setSuccess('Leave type created');
      }
      setForm(null);
      await load();
    } catch (e: any) {
      setFormError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: any) => {
    if (!confirm('Delete leave type "' + p.name + '"? It will be removed for all employees and cannot be undone.')) return;
    setError('');
    setSuccess('');
    try {
      await api('/leave-policy/' + p.id, { method: 'DELETE' });
      setSuccess('Leave type deleted');
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to delete');
    }
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">Leave Policy</h2>
          <p className="text-slate-400 text-sm mt-1">Set how many days each leave type gets per year, and whether it is paid.</p>
        </div>
        <button onClick={openNew} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">+ New Leave Type</button>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {success && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{success}</div>}

      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3">Leave Type</th>
                <th className="px-4 py-3">Days / Year</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Carry Forward</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {policies.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-6 text-slate-400 text-center">No leave types yet.</td></tr>
              )}
              {policies.map((p) => (
                <tr key={p.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-sm">
                    {p.name}
                    <p className="text-xs text-slate-500">{p.leaveType}{p.isDefault ? '' : ' | custom'}</p>
                  </td>
                  <td className="px-4 py-3 text-sm">{p.totalDays}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${p.isPaid ? 'bg-green-500/20 text-green-400' : 'bg-purple-500/20 text-purple-400'}`}>{p.isPaid ? 'Paid' : 'Unpaid'}</span>
                  </td>
                  <td className="px-4 py-3 text-sm">{p.isCarryForward ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${p.isActive ? 'bg-green-500/20 text-green-400' : 'bg-slate-500/20 text-slate-400'}`}>{p.isActive ? 'Active' : 'Inactive'}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(p)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Edit</button>
                      <button onClick={() => remove(p)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SupervisorManager />

      {form && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">{form.id ? 'Edit Leave Type' : 'New Leave Type'}</h3>
            {formError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{formError}</div>}

            <label className="block text-sm font-medium mb-2">Name</label>
            <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Study Leave" className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg mb-4" />

            <label className="block text-sm font-medium mb-2">Total days per year</label>
            <input type="number" min={0} value={form.totalDays} onChange={(e) => setForm({ ...form, totalDays: e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg mb-4" />

            <div className="space-y-2 mb-4">
              <label className="flex items-center gap-2 cursor-pointer bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                <input type="checkbox" checked={form.isPaid} onChange={(e) => setForm({ ...form, isPaid: e.target.checked })} className="w-4 h-4" />
                Paid leave (unchecked = counted as unpaid in attendance and payroll)
              </label>
              <label className="flex items-center gap-2 cursor-pointer bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                <input type="checkbox" checked={form.isCarryForward} onChange={(e) => setForm({ ...form, isCarryForward: e.target.checked })} className="w-4 h-4" />
                Carry forward unused days to next year
              </label>
              {form.id && (
                <label className="flex items-center gap-2 cursor-pointer bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                  <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="w-4 h-4" />
                  Active (employees can apply for it)
                </label>
              )}
              {form.id && (
                <label className="flex items-center gap-2 cursor-pointer bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm">
                  <input type="checkbox" checked={form.applyToBalances} onChange={(e) => setForm({ ...form, applyToBalances: e.target.checked })} className="w-4 h-4" />
                  Also update this year's existing balances if total days changed
                </label>
              )}
            </div>

            <div className="flex gap-2">
              <button onClick={save} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
              <button onClick={() => setForm(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}