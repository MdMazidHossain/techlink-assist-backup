'use client';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { startImpersonation } from '../../../lib/impersonate';
import ModulePicker from '../../../components/ModulePicker';
import { presetModules, resolveModules } from '../../../lib/modules';
import { planModules, planTypeFor } from '../../../lib/planModules';

const EMPTY_CREATE = {
  name: '', subdomain: '', adminEmail: '', adminPassword: '',
  adminFirstName: '', adminLastName: '', subscriptionPlanId: '',
  planType: 'CORPORATE_OFFICE', enabledModules: presetModules('CORPORATE_OFFICE'),
};

const INPUT = 'px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg w-full';

function statusCls(s: string) {
  if (s === 'ACTIVE') return 'bg-green-500/20 text-green-400';
  if (s === 'SUSPENDED') return 'bg-red-500/20 text-red-400';
  return 'bg-yellow-500/20 text-yellow-400';
}

function fmtDate(v: any) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime()) ? '-' : d.toLocaleDateString();
}

function StatBox({ label, value }: { label: string; value: any }) {
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-lg p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
}

export default function CompaniesPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ ...EMPTY_CREATE });
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] = useState<any>(null);
  const [editForm, setEditForm] = useState<any>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<any>(null);
  const [confirmText, setConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [details, setDetails] = useState<any>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');

  const fetchData = async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      const [t, p] = await Promise.all([
        apiRequest('/superadmin/tenants'),
        apiRequest('/superadmin/plans'),
      ]);
      setTenants(Array.isArray(t) ? t : []);
      setPlans(Array.isArray(p) ? p : []);
    } catch (e: any) {
      setTenants([]);
      setPlans([]);
      setErrorMsg(e.message || 'Failed to load companies');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  // ---------- Create ----------
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (formData.adminPassword.length < 8) { setErrorMsg('Admin password must be at least 8 characters'); return; }
    setCreating(true);
    try {
      await apiRequest('/superadmin/tenants', { method: 'POST', body: JSON.stringify(formData) });
      setSuccessMsg('Company "' + formData.name + '" created! Admin: ' + formData.adminEmail);
      setFormData({ ...EMPTY_CREATE });
      setShowForm(false);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create company');
    } finally {
      setCreating(false);
    }
  };

  // ---------- Login as Admin (support) ----------
  const loginAsAdmin = async (tenant: any) => {
    setErrorMsg('');
    setSuccessMsg('');
    if (!confirm('Log in as the Company Admin of "' + tenant.name + '"?\n\nThis action is recorded in the Audit Log.')) return;
    try {
      await startImpersonation(tenant.id);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to log in as admin');
    }
  };

  // ---------- Plan -> modules (Super Admin can still change the ticks afterwards) ----------
  const pickPlanCreate = (planId: string) => {
    const plan = plans.find((p) => p.id === planId);
    const mods = planModules(plan);
    if (mods) setFormData({ ...formData, subscriptionPlanId: planId, planType: planTypeFor(mods), enabledModules: mods });
    else setFormData({ ...formData, subscriptionPlanId: planId });
  };

  const pickPlanEdit = (planId: string) => {
    const plan = plans.find((p) => p.id === planId);
    const mods = planModules(plan);
    if (mods) setEditForm({ ...editForm, subscriptionPlanId: planId, planType: planTypeFor(mods), enabledModules: mods });
    else setEditForm({ ...editForm, subscriptionPlanId: planId });
  };

  // ---------- Suspend / Activate ----------
  const toggleStatus = async (tenant: any) => {
    setErrorMsg('');
    setSuccessMsg('');
    const newStatus = tenant.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await apiRequest('/superadmin/tenants/' + tenant.id + '/status', { method: 'PATCH', body: JSON.stringify({ status: newStatus }) });
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to change status');
    }
  };

  // ---------- Edit ----------
  const openEdit = async (t: any) => {
    setEditError('');
    setEditing(t);
    setEditForm(null);
    setEditLoading(true);
    try {
      const d = await apiRequest('/superadmin/tenants/' + t.id);
      setEditForm({
        name: d.tenant.name,
        subdomain: d.tenant.subdomain,
        subscriptionPlanId: d.tenant.subscriptionPlanId || '',
        status: d.tenant.status,
        planType: d.tenant.planType || 'CORPORATE_OFFICE',
        enabledModules: resolveModules(d.tenant.planType, d.tenant.enabledModules),
        adminExists: !!d.admin,
        adminEmail: d.admin ? d.admin.email : '',
        adminPassword: '',
      });
    } catch (err: any) {
      setEditError(err.message || 'Failed to load company');
    } finally {
      setEditLoading(false);
    }
  };

  const saveEdit = async () => {
    setEditError('');
    if (editForm.adminPassword && editForm.adminPassword.length < 8) { setEditError('New admin password must be at least 8 characters'); return; }
    setSaving(true);
    try {
      const body: any = {
        name: editForm.name,
        subdomain: editForm.subdomain,
        status: editForm.status,
        subscriptionPlanId: editForm.subscriptionPlanId,
        planType: editForm.planType,
        enabledModules: editForm.enabledModules,
      };
      if (editForm.adminExists) {
        body.adminEmail = editForm.adminEmail;
        if (editForm.adminPassword) body.adminPassword = editForm.adminPassword;
      }
      await apiRequest('/superadmin/tenants/' + editing.id, { method: 'PATCH', body: JSON.stringify(body) });
      setSuccessMsg('Company "' + editForm.name + '" updated');
      setEditing(null);
      setEditForm(null);
      fetchData();
    } catch (err: any) {
      setEditError(err.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  // ---------- Delete ----------
  const openDelete = (t: any) => {
    setDeleteError('');
    setConfirmText('');
    setDeleting(t);
  };

  const confirmDelete = async () => {
    setDeleteError('');
    setDeleteBusy(true);
    try {
      const r = await apiRequest('/superadmin/tenants/' + deleting.id + '?confirm=' + encodeURIComponent(confirmText), { method: 'DELETE' });
      setSuccessMsg(r && r.message ? r.message : 'Company deleted');
      setDeleting(null);
      fetchData();
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete');
    } finally {
      setDeleteBusy(false);
    }
  };

  // ---------- Details ----------
  const openDetails = async (t: any) => {
    setDetailsError('');
    setDetails(null);
    setDetailsLoading(true);
    try {
      setDetails(await apiRequest('/superadmin/tenants/' + t.id));
    } catch (err: any) {
      setDetailsError(err.message || 'Failed to load details');
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeDetails = () => {
    setDetails(null);
    setDetailsError('');
    setDetailsLoading(false);
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold">Companies</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">
          {showForm ? 'Cancel' : '+ New Company'}
        </button>
      </div>

      {errorMsg && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4">{errorMsg}</div>}
      {successMsg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4">{successMsg}</div>}

      {showForm && (
        <form onSubmit={handleCreate} className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6">
          <h3 className="text-lg font-semibold mb-4">Create New Company</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input type="text" placeholder="Company Name (e.g. ABC Ltd)" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className={INPUT} />
            <input type="text" placeholder="Subdomain (e.g. abc)" value={formData.subdomain} onChange={(e) => setFormData({ ...formData, subdomain: e.target.value })} required className={INPUT} />
            <input type="text" placeholder="Admin First Name" value={formData.adminFirstName} onChange={(e) => setFormData({ ...formData, adminFirstName: e.target.value })} required className={INPUT} />
            <input type="text" placeholder="Admin Last Name" value={formData.adminLastName} onChange={(e) => setFormData({ ...formData, adminLastName: e.target.value })} required className={INPUT} />
            <input type="email" placeholder="Admin Email" value={formData.adminEmail} onChange={(e) => setFormData({ ...formData, adminEmail: e.target.value })} required className={INPUT} />
            <input type="password" placeholder="Admin Password (min 8 chars)" value={formData.adminPassword} onChange={(e) => setFormData({ ...formData, adminPassword: e.target.value })} required minLength={8} className={INPUT} />
            <select value={formData.subscriptionPlanId} onChange={(e) => pickPlanCreate(e.target.value)} className={INPUT + ' md:col-span-2'}>
              <option value="">-- Select Subscription Plan --</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>{p.name} - {'\u09F3'}{p.price}/{String(p.billingCycle).toLowerCase()}</option>
              ))}
            </select>
          </div>
          <div className="mt-4">
            <ModulePicker
              planType={formData.planType}
              modules={formData.enabledModules}
              onChange={(pt, mods) => setFormData({ ...formData, planType: pt, enabledModules: mods })}
            />
          </div>
          <button type="submit" disabled={creating} className="mt-4 px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
            {creating ? 'Creating...' : 'Create Company + Admin'}
          </button>
        </form>
      )}

      {loading ? <p className="text-slate-400">Loading...</p> : tenants.length === 0 ? <p className="text-slate-400">No companies yet.</p> : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Subdomain</th>
                <th className="px-6 py-3">Plan</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Users</th>
                <th className="px-6 py-3">Tickets</th>
                <th className="px-6 py-3">Assets</th>
                <th className="px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((t) => (
                <tr key={t.id} className="border-t border-slate-700">
                  <td className="px-6 py-4">{t.name}</td>
                  <td className="px-6 py-4 font-mono text-sm text-slate-400">{t.subdomain}</td>
                  <td className="px-6 py-4 text-sm">{t.subscriptionPlan?.name || 'None'}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${statusCls(t.status)}`}>{t.status}</span>
                  </td>
                  <td className="px-6 py-4">{t._count?.users || 0}</td>
                  <td className="px-6 py-4">{t._count?.tickets || 0}</td>
                  <td className="px-6 py-4">{t._count?.assets || 0}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => openDetails(t)} className="px-3 py-1 rounded text-xs font-semibold bg-slate-600 hover:bg-slate-500">Details</button>
                      <button onClick={() => loginAsAdmin(t)} disabled={!!t.isSuspended || t.status === 'SUSPENDED'} className="px-3 py-1 rounded text-xs font-semibold bg-yellow-600 hover:bg-yellow-500 disabled:opacity-40">Login as Admin</button>
                      <button onClick={() => openEdit(t)} className="px-3 py-1 rounded text-xs font-semibold bg-blue-600 hover:bg-blue-500">Edit</button>
                      <button onClick={() => toggleStatus(t)} className={`px-3 py-1 rounded text-xs font-semibold ${t.status === 'ACTIVE' ? 'bg-orange-600 hover:bg-orange-500' : 'bg-green-600 hover:bg-green-500'}`}>
                        {t.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                      </button>
                      <button onClick={() => openDelete(t)} className="px-3 py-1 rounded text-xs font-semibold bg-red-600 hover:bg-red-500">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ---------- Edit modal ---------- */}
      {editing && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-4">Edit Company</h3>
            {editError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{editError}</div>}
            {editLoading && <p className="text-slate-400">Loading...</p>}
            {editForm && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Company Name</label>
                  <input type="text" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className={INPUT} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Subdomain</label>
                  <input type="text" value={editForm.subdomain} onChange={(e) => setEditForm({ ...editForm, subdomain: e.target.value })} className={INPUT} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Plan</label>
                    <select value={editForm.subscriptionPlanId} onChange={(e) => pickPlanEdit(e.target.value)} className={INPUT}>
                      <option value="">No plan</option>
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Status</label>
                    <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className={INPUT}>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                      <option value="TRIAL">TRIAL</option>
                    </select>
                  </div>
                </div>

                <ModulePicker
                  planType={editForm.planType}
                  modules={editForm.enabledModules}
                  onChange={(pt, mods) => setEditForm({ ...editForm, planType: pt, enabledModules: mods })}
                />

                <div className="border-t border-slate-700 pt-4">
                  <p className="text-sm font-semibold mb-3">Company Admin</p>
                  {!editForm.adminExists ? (
                    <p className="text-sm text-yellow-400">This company has no Company Admin user.</p>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium mb-2">Admin Email</label>
                        <input type="email" value={editForm.adminEmail} onChange={(e) => setEditForm({ ...editForm, adminEmail: e.target.value })} className={INPUT} />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">New Admin Password</label>
                        <input type="password" value={editForm.adminPassword} onChange={(e) => setEditForm({ ...editForm, adminPassword: e.target.value })} placeholder="Leave blank to keep the current password" className={INPUT} />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2">
                  <button onClick={saveEdit} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save Changes'}</button>
                  <button onClick={() => { setEditing(null); setEditForm(null); }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
                </div>
              </div>
            )}
            {!editForm && !editLoading && (
              <button onClick={() => { setEditing(null); setEditForm(null); }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Close</button>
            )}
          </div>
        </div>
      )}

      {/* ---------- Delete modal ---------- */}
      {deleting && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-red-500/60 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold text-red-400 mb-2">Delete Company</h3>
            <p className="text-sm text-slate-300 mb-3">
              You are about to permanently delete <span className="font-semibold">{deleting.name}</span> together with all of its data:
              {' '}{deleting._count?.users || 0} users, {deleting._count?.tickets || 0} tickets, {deleting._count?.assets || 0} assets, devices, billing, attendance, payroll and more.
              This cannot be undone.
            </p>
            <p className="text-sm text-slate-400 mb-2">
              Type <span className="font-mono text-white">{deleting.subdomain}</span> to confirm:
            </p>
            <input type="text" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className={INPUT + ' mb-4'} />
            {deleteError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{deleteError}</div>}
            <div className="flex gap-2">
              <button onClick={confirmDelete} disabled={deleteBusy || confirmText !== deleting.subdomain} className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-500 rounded-lg font-semibold disabled:opacity-40">
                {deleteBusy ? 'Deleting...' : 'Delete Forever'}
              </button>
              <button onClick={() => setDeleting(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Details modal ---------- */}
      {(detailsLoading || details || detailsError) && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-xl font-bold">Company Details</h3>
              <button onClick={closeDetails} className="text-slate-400 hover:text-white text-2xl leading-none">x</button>
            </div>

            {detailsLoading && <p className="text-slate-400">Loading...</p>}
            {detailsError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg text-sm">{detailsError}</div>}

            {details && (
              <div className="space-y-6">
                <div>
                  <div className="flex flex-wrap items-center gap-3 mb-1">
                    <p className="text-2xl font-bold">{details.tenant.name}</p>
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${statusCls(details.tenant.status)}`}>{details.tenant.status}</span>
                  </div>
                  <p className="text-sm text-slate-400 font-mono">{details.tenant.subdomain}</p>
                  <p className="text-sm text-slate-400 mt-2">
                    Plan: <span className="text-white">{details.tenant.plan ? details.tenant.plan.name : 'None'}</span>
                    {details.tenant.plan ? ' (' + '\u09F3' + details.tenant.plan.price + '/' + String(details.tenant.plan.billingCycle).toLowerCase() + ')' : ''}
                    {' | '}Plan ends: <span className="text-white">{fmtDate(details.tenant.subscriptionEndsAt)}</span>
                    {' | '}Created: <span className="text-white">{fmtDate(details.tenant.createdAt)}</span>
                  </p>
                  <p className="text-sm text-slate-400 mt-1">
                    Company Admin:{' '}
                    <span className="text-white">
                      {details.admin ? details.admin.firstName + ' ' + details.admin.lastName + ' (' + details.admin.email + ')' : 'none'}
                    </span>
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <StatBox label="Users" value={details.counts.users} />
                  <StatBox label="Tickets" value={details.counts.tickets} />
                  <StatBox label="Assets" value={details.counts.assets} />
                  <StatBox label="Devices" value={details.counts.devices} />
                  <StatBox label="Departments" value={details.counts.departments} />
                  <StatBox label="Leave Requests" value={details.counts.leaveRequests} />
                  <StatBox label="Inventory Items" value={details.counts.inventoryItems} />
                  <StatBox label="Invoices" value={details.counts.invoices} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
                    <p className="text-sm font-semibold mb-2">Users by role</p>
                    {Object.entries(details.usersByRole).map(([k, v]: any) => (
                      <div key={k} className="flex justify-between text-sm py-1"><span className="text-slate-400">{k}</span><span>{v}</span></div>
                    ))}
                  </div>
                  <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
                    <p className="text-sm font-semibold mb-2">Tickets by status</p>
                    {Object.entries(details.ticketsByStatus).map(([k, v]: any) => (
                      <div key={k} className="flex justify-between text-sm py-1"><span className="text-slate-400">{k}</span><span>{v}</span></div>
                    ))}
                  </div>
                  <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
                    <p className="text-sm font-semibold mb-2">Assets by status</p>
                    {Object.entries(details.assetsByStatus).map(([k, v]: any) => (
                      <div key={k} className="flex justify-between text-sm py-1"><span className="text-slate-400">{k}</span><span>{v}</span></div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-lg font-semibold mb-2">Billing</p>
                  <div className="grid grid-cols-3 gap-3 mb-3">
                    <StatBox label="Total paid" value={'\u09F3' + details.billing.totalPaid} />
                    <StatBox label="Paid invoices" value={details.billing.paidInvoices} />
                    <StatBox label="Pending invoices" value={details.billing.pendingInvoices} />
                  </div>
                  {details.billing.recent.length === 0 ? (
                    <p className="text-sm text-slate-400">No invoices yet.</p>
                  ) : (
                    <div className="bg-slate-900 border border-slate-700 rounded-lg overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-700">
                          <tr>
                            <th className="px-4 py-2">Invoice</th>
                            <th className="px-4 py-2">Amount</th>
                            <th className="px-4 py-2">Status</th>
                            <th className="px-4 py-2">Due</th>
                            <th className="px-4 py-2">Paid</th>
                          </tr>
                        </thead>
                        <tbody>
                          {details.billing.recent.map((inv: any) => (
                            <tr key={inv.id} className="border-t border-slate-700">
                              <td className="px-4 py-2">{inv.invoiceNumber}</td>
                              <td className="px-4 py-2">{'\u09F3'}{inv.amount}</td>
                              <td className="px-4 py-2">{inv.status}</td>
                              <td className="px-4 py-2">{fmtDate(inv.dueDate)}</td>
                              <td className="px-4 py-2">{fmtDate(inv.paidAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-lg font-semibold mb-2">Users ({details.users.length})</p>
                  <div className="bg-slate-900 border border-slate-700 rounded-lg overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-700">
                        <tr>
                          <th className="px-4 py-2">Name</th>
                          <th className="px-4 py-2">Email</th>
                          <th className="px-4 py-2">Role</th>
                          <th className="px-4 py-2">Status</th>
                          <th className="px-4 py-2">Last login</th>
                        </tr>
                      </thead>
                      <tbody>
                        {details.users.map((u: any) => (
                          <tr key={u.id} className="border-t border-slate-700">
                            <td className="px-4 py-2">{u.firstName} {u.lastName}</td>
                            <td className="px-4 py-2">{u.email}</td>
                            <td className="px-4 py-2">{u.role}</td>
                            <td className="px-4 py-2">{u.status}</td>
                            <td className="px-4 py-2">{fmtDate(u.lastLoginAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}