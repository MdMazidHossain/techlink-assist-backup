'use client';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/api';

const INPUT = 'px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg w-full';

function roleCls(r: string) {
  if (r === 'COMPANY_ADMIN') return 'bg-orange-500/20 text-orange-400';
  if (r === 'TECHNICIAN') return 'bg-purple-500/20 text-purple-400';
  return 'bg-blue-500/20 text-blue-400';
}

function statusCls(s: string) {
  if (s === 'ACTIVE') return 'bg-green-500/20 text-green-400';
  if (s === 'SUSPENDED') return 'bg-red-500/20 text-red-400';
  return 'bg-slate-500/20 text-slate-400';
}

export default function SuperAdminUsers() {
  const [users, setUsers] = useState<any[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState<any>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      const [u, t] = await Promise.all([
        apiRequest('/superadmin/users'),
        apiRequest('/superadmin/tenants'),
      ]);
      setUsers(Array.isArray(u) ? u : []);
      setTenants(Array.isArray(t) ? t : []);
      setError('');
    } catch (e: any) {
      setUsers([]);
      setError(e.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = users.filter((u) => {
    if (companyFilter !== 'all' && u.tenantId !== companyFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (u.firstName + ' ' + u.lastName + ' ' + u.email).toLowerCase().includes(q);
  });

  const openEdit = (u: any) => {
    setFormError('');
    setEditing(u);
    setForm({
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      role: u.role,
      status: u.status,
      password: '',
    });
  };

  const save = async () => {
    setFormError('');
    if (form.password && form.password.length < 8) { setFormError('New password must be at least 8 characters'); return; }
    setSaving(true);
    try {
      const body: any = {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        role: form.role,
        status: form.status,
      };
      if (form.password) body.password = form.password;
      await apiRequest('/superadmin/users/' + editing.id, { method: 'PATCH', body: JSON.stringify(body) });
      setSuccess('User updated');
      setEditing(null);
      setForm(null);
      load();
    } catch (e: any) {
      setFormError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (u: any) => {
    setError('');
    setSuccess('');
    const ok = confirm(
      'Delete user ' + u.firstName + ' ' + u.lastName + ' (' + u.email + ')?\n\nTheir tickets, leave requests and attendance data will be deleted too. This cannot be undone.',
    );
    if (!ok) return;
    try {
      await apiRequest('/superadmin/users/' + u.id, { method: 'DELETE' });
      setSuccess('User deleted');
      load();
    } catch (e: any) {
      setError(e.message || 'Failed to delete user');
    }
  };

  return (
    <div className="p-4 md:p-8">
      <h2 className="text-3xl font-bold mb-6">All Users (Client Companies)</h2>

      <div className="flex flex-wrap gap-3 items-center mb-4">
        <select value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
          <option value="all">All Companies</option>
          {tenants.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email..." className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
        <span className="text-sm text-slate-400">Showing {filtered.length} of {users.length} users</span>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {success && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{success}</div>}

      {loading ? <p className="text-slate-400">Loading...</p> : filtered.length === 0 ? <p className="text-slate-400">No users found.</p> : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Email</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Company</th>
                <th className="px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-t border-slate-700">
                  <td className="px-6 py-4">{u.firstName} {u.lastName}</td>
                  <td className="px-6 py-4">{u.email}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${roleCls(u.role)}`}>{u.role}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${statusCls(u.status)}`}>{u.status}</span>
                  </td>
                  <td className="px-6 py-4 text-slate-400">{u.tenant?.name}</td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(u)} className="px-3 py-1 rounded text-xs font-semibold bg-blue-600 hover:bg-blue-500">Edit</button>
                      <button onClick={() => remove(u)} className="px-3 py-1 rounded text-xs font-semibold bg-red-600 hover:bg-red-500">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && form && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold mb-1">Edit User</h3>
            <p className="text-sm text-slate-400 mb-4">Company: {editing.tenant?.name}</p>
            {formError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{formError}</div>}

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">First Name</label>
                  <input type="text" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={INPUT} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Last Name</label>
                  <input type="text" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={INPUT} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Email</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={INPUT} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Role</label>
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={INPUT}>
                    <option value="COMPANY_ADMIN">COMPANY_ADMIN</option>
                    <option value="TECHNICIAN">TECHNICIAN</option>
                    <option value="EMPLOYEE">EMPLOYEE</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={INPUT}>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">New Password</label>
                <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Leave blank to keep the current password" className={INPUT} />
              </div>

              <div className="flex gap-2 pt-2">
                <button onClick={save} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save Changes'}</button>
                <button onClick={() => { setEditing(null); setForm(null); }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}