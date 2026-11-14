'use client';
import { useEffect, useState } from 'react';

export default function PlansPage() {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);
  const [formData, setFormData] = useState({ name: '', description: '', price: 999, billingCycle: 'MONTHLY', maxUsers: 10, maxAssets: 50, maxDevices: 10 });

  const fetchPlans = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch('/api/superadmin/plans', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setPlans(Array.isArray(data) ? data : []);
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPlans(); }, []);

  const openCreate = () => {
    setEditingPlan(null);
    setFormData({ name: '', description: '', price: 999, billingCycle: 'MONTHLY', maxUsers: 10, maxAssets: 50, maxDevices: 10 });
    setShowForm(true);
  };

  const openEdit = (plan: any) => {
    setEditingPlan(plan);
    setFormData({
      name: plan.name, description: plan.description || '', price: plan.price,
      billingCycle: plan.billingCycle, maxUsers: plan.maxUsers, maxAssets: plan.maxAssets, maxDevices: plan.maxDevices,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('token');

    const url = editingPlan
      ? `/api/superadmin/plans/${editingPlan.id}`
      : '/api/superadmin/plans';
    const method = editingPlan ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(formData),
    });

    if (res.ok) {
      setShowForm(false);
      setEditingPlan(null);
      fetchPlans();
    }
  };

  const deletePlan = async (id: string) => {
    if (!confirm('Are you sure you want to deactivate this plan?')) return;
    const token = localStorage.getItem('token');
    await fetch(`/api/superadmin/plans/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    fetchPlans();
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold">Subscription Plans</h2>
        <button onClick={openCreate} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">+ New Plan</button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6">
          <h3 className="text-lg font-semibold mb-4">{editingPlan ? 'Edit Plan' : 'Create New Plan'}</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input type="text" placeholder="Plan Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <input type="number" placeholder="Price (৳)" value={formData.price} onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) })} required className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <select value={formData.billingCycle} onChange={(e) => setFormData({ ...formData, billingCycle: e.target.value })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
            </select>
            <input type="number" placeholder="Max Users" value={formData.maxUsers} onChange={(e) => setFormData({ ...formData, maxUsers: parseInt(e.target.value) })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <input type="number" placeholder="Max Assets" value={formData.maxAssets} onChange={(e) => setFormData({ ...formData, maxAssets: parseInt(e.target.value) })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <input type="number" placeholder="Max Devices" value={formData.maxDevices} onChange={(e) => setFormData({ ...formData, maxDevices: parseInt(e.target.value) })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
          </div>
          <div className="flex gap-2 mt-4">
            <button type="submit" className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">{editingPlan ? 'Update Plan' : 'Create Plan'}</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-6 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
          </div>
        </form>
      )}

      {loading ? <p className="text-slate-400">Loading...</p> : plans.length === 0 ? <p className="text-slate-400">No plans configured.</p> : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((plan) => (
            <div key={plan.id} className={`bg-slate-800 border rounded-xl p-6 ${plan.isActive ? 'border-slate-700' : 'border-red-500/50 opacity-60'}`}>
              <div className="flex justify-between items-start mb-2">
                <h3 className="text-xl font-bold">{plan.name}</h3>
                {!plan.isActive && <span className="px-2 py-1 rounded text-xs font-semibold bg-red-500/20 text-red-400">INACTIVE</span>}
              </div>
              <p className="text-3xl font-bold text-blue-400 mb-1">৳{plan.price}</p>
              <p className="text-xs text-slate-400 mb-4">/{plan.billingCycle.toLowerCase()}</p>
              <ul className="text-sm space-y-1 text-slate-300 mb-4">
                <li>✓ {plan.maxUsers} Users</li>
                <li>✓ {plan.maxAssets} Assets</li>
                <li>✓ {plan.maxDevices} Devices</li>
              </ul>
              <div className="flex gap-2">
                <button onClick={() => openEdit(plan)} className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded text-sm font-semibold">Edit</button>
                {plan.isActive && (
                  <button onClick={() => deletePlan(plan.id)} className="px-3 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-semibold">Deactivate</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
