'use client';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import ModulePicker from '../../../components/ModulePicker';
import { MODULE_LABELS, presetModules } from '../../../lib/modules';
import { planModules } from '../../../lib/planModules';

const EMPTY_FORM = { name: '', description: '', price: 999, billingCycle: 'MONTHLY', maxUsers: 10, maxAssets: 50, maxDevices: 10 };
const INPUT = 'px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg w-full';

export default function PlansPage() {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [formData, setFormData] = useState<any>({ ...EMPTY_FORM });
  const [features, setFeatures] = useState<string[]>(presetModules('CORPORATE_OFFICE'));
  const [pickerType, setPickerType] = useState('CORPORATE_OFFICE');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchPlans = async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      const data = await apiRequest('/superadmin/plans');
      setPlans(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setPlans([]);
      setErrorMsg(e.message || 'Failed to load plans');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPlans(); }, []);

  const openCreate = () => {
    setErrorMsg('');
    setSuccessMsg('');
    setEditingPlan(null);
    setFormData({ ...EMPTY_FORM });
    setPickerType('CORPORATE_OFFICE');
    setFeatures(presetModules('CORPORATE_OFFICE'));
    setShowForm(true);
  };

  const openEdit = (plan: any) => {
    setErrorMsg('');
    setSuccessMsg('');
    setEditingPlan(plan);
    setFormData({
      name: plan.name, description: plan.description || '', price: plan.price,
      billingCycle: plan.billingCycle, maxUsers: plan.maxUsers, maxAssets: plan.maxAssets, maxDevices: plan.maxDevices,
    });
    setPickerType('CUSTOM');
    setFeatures(planModules(plan) || []);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (features.length === 0) {
      if (!confirm('No modules are selected. Companies created with this plan will not get any modules from it.\n\nSave anyway?')) return;
    }
    setSaving(true);
    try {
      const url = editingPlan ? '/superadmin/plans/' + editingPlan.id : '/superadmin/plans';
      await apiRequest(url, {
        method: editingPlan ? 'PATCH' : 'POST',
        body: JSON.stringify({ ...formData, features }),
      });
      setSuccessMsg(editingPlan ? 'Plan updated' : 'Plan created');
      setShowForm(false);
      setEditingPlan(null);
      fetchPlans();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save plan');
    } finally {
      setSaving(false);
    }
  };

  const deletePlan = async (id: string) => {
    if (!confirm('Are you sure you want to deactivate this plan?')) return;
    setErrorMsg('');
    try {
      await apiRequest('/superadmin/plans/' + id, { method: 'DELETE' });
      fetchPlans();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to deactivate plan');
    }
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold">Subscription Plans</h2>
        <button onClick={openCreate} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">+ New Plan</button>
      </div>

      {errorMsg && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{errorMsg}</div>}
      {successMsg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{successMsg}</div>}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6">
          <h3 className="text-lg font-semibold mb-4">{editingPlan ? 'Edit Plan' : 'Create New Plan'}</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input type="text" placeholder="Plan Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className={INPUT} />
            <input type="number" placeholder={'Price (\u09F3)'} value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value === '' ? '' : parseFloat(e.target.value) })} required className={INPUT} />
            <select value={formData.billingCycle} onChange={(e) => setFormData({ ...formData, billingCycle: e.target.value })} className={INPUT}>
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
            </select>
            <input type="number" placeholder="Max Users" value={formData.maxUsers} onChange={(e) => setFormData({ ...formData, maxUsers: e.target.value === '' ? '' : parseInt(e.target.value) })} className={INPUT} />
            <input type="number" placeholder="Max Assets" value={formData.maxAssets} onChange={(e) => setFormData({ ...formData, maxAssets: e.target.value === '' ? '' : parseInt(e.target.value) })} className={INPUT} />
            <input type="number" placeholder="Max Devices" value={formData.maxDevices} onChange={(e) => setFormData({ ...formData, maxDevices: e.target.value === '' ? '' : parseInt(e.target.value) })} className={INPUT} />
            <input type="text" placeholder="Description (optional)" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className={INPUT + ' md:col-span-3'} />
          </div>

          <div className="mt-4">
            <p className="text-sm font-semibold mb-2">Features included in this plan</p>
            <ModulePicker
              planType={pickerType}
              modules={features}
              onChange={(pt, mods) => { setPickerType(pt); setFeatures(mods); }}
            />
            <p className="text-xs text-slate-500 mt-2">Use Select All for a Full Access plan. When you pick this plan for a new company, these modules are ticked automatically (you can still change them for that company).</p>
          </div>

          <div className="flex gap-2 mt-4">
            <button type="submit" disabled={saving} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : editingPlan ? 'Update Plan' : 'Create Plan'}</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-6 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
          </div>
        </form>
      )}

      {loading ? <p className="text-slate-400">Loading...</p> : plans.length === 0 ? <p className="text-slate-400">No plans configured.</p> : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((plan) => {
            const mods = planModules(plan);
            return (
              <div key={plan.id} className={`bg-slate-800 border rounded-xl p-6 ${plan.isActive ? 'border-slate-700' : 'border-red-500/50 opacity-60'}`}>
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-xl font-bold">{plan.name}</h3>
                  {!plan.isActive && <span className="px-2 py-1 rounded text-xs font-semibold bg-red-500/20 text-red-400">INACTIVE</span>}
                </div>
                <p className="text-3xl font-bold text-blue-400 mb-1">{'\u09F3'}{plan.price}</p>
                <p className="text-xs text-slate-400 mb-4">/{String(plan.billingCycle).toLowerCase()}</p>
                <ul className="text-sm space-y-1 text-slate-300 mb-4">
                  <li>{'\u2713'} {plan.maxUsers} Users</li>
                  <li>{'\u2713'} {plan.maxAssets} Assets</li>
                  <li>{'\u2713'} {plan.maxDevices} Devices</li>
                </ul>
                <div className="mb-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Modules</p>
                  {mods ? (
                    <div className="flex flex-wrap gap-1">
                      {mods.map((m) => (
                        <span key={m} className="px-2 py-0.5 rounded bg-blue-600/20 border border-blue-500/40 text-xs text-blue-200">{MODULE_LABELS[m] || m}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-yellow-400">No modules saved. Edit this plan to add them.</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(plan)} className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded text-sm font-semibold">Edit</button>
                  {plan.isActive && (
                    <button onClick={() => deletePlan(plan.id)} className="px-3 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-semibold">Deactivate</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}