'use client';
import { useEffect, useState } from 'react';

export default function OrganizationPage() {
  const [tab, setTab] = useState<'departments' | 'designations' | 'branches' | 'directory'>('departments');
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [directory, setDirectory] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', address: '', city: '' });
  const [editing, setEditing] = useState<any>(null);

  const getToken = () => localStorage.getItem('token');

  const fetchAll = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [d, ds, b, dir] = await Promise.all([
        fetch('/api/organization/departments', { headers }).then(r => r.json()),
        fetch('/api/organization/designations', { headers }).then(r => r.json()),
        fetch('/api/organization/branches', { headers }).then(r => r.json()),
        fetch('/api/organization/directory', { headers }).then(r => r.json()),
      ]);
      setDepartments(Array.isArray(d) ? d : []);
      setDesignations(Array.isArray(ds) ? ds : []);
      setBranches(Array.isArray(b) ? b : []);
      setDirectory(Array.isArray(dir) ? dir : []);
    } catch {}
  };

  useEffect(() => { fetchAll(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    const endpoint = tab === 'departments' ? 'departments' : tab === 'designations' ? 'designations' : 'branches';
    const method = editing ? 'PATCH' : 'POST';
    const url = editing ? `/api/organization/${endpoint}/${editing.id}` : `/api/organization/${endpoint}`;

    const body: any = { name: formData.name, description: formData.description };
    if (tab === 'branches') { body.address = formData.address; body.city = formData.city; }

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setShowForm(false); setEditing(null);
      setFormData({ name: '', description: '', address: '', city: '' });
      fetchAll();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this item?')) return;
    const token = getToken();
    const endpoint = tab === 'departments' ? 'departments' : tab === 'designations' ? 'designations' : 'branches';
    await fetch(`/api/organization/${endpoint}/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    fetchAll();
  };

  const openCreate = () => { setEditing(null); setFormData({ name: '', description: '', address: '', city: '' }); setShowForm(true); };
  const openEdit = (item: any) => { setEditing(item); setFormData({ name: item.name, description: item.description || '', address: item.address || '', city: item.city || '' }); setShowForm(true); };

  const items = tab === 'departments' ? departments : tab === 'designations' ? designations : branches;

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold mb-6">Organization Structure</h2>

      <div className="flex gap-2 mb-6 border-b border-slate-700">
        {[
          { key: 'departments', label: '🏢 Departments', count: departments.length },
          { key: 'designations', label: '👔 Designations', count: designations.length },
          { key: 'branches', label: '📍 Branches', count: branches.length },
          { key: 'directory', label: '👥 Directory', count: directory.length },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => { setTab(t.key as any); setShowForm(false); }}
            className={`px-4 py-2 font-semibold rounded-t-lg ${tab === t.key ? 'bg-blue-600 text-white' : 'hover:bg-slate-700'}`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {tab !== 'directory' && (
        <button onClick={openCreate} className="mb-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">+ Add {tab === 'departments' ? 'Department' : tab === 'designations' ? 'Designation' : 'Branch'}</button>
      )}

      {showForm && tab !== 'directory' && (
        <form onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6">
          <div className="space-y-4">
            <input type="text" placeholder="Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            {tab !== 'branches' && (
              <textarea placeholder="Description (optional)" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={2} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            )}
            {tab === 'branches' && (
              <>
                <input type="text" placeholder="Address" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
                <input type="text" placeholder="City" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
              </>
            )}
          </div>
          <div className="flex gap-2 mt-4">
            <button type="submit" className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">{editing ? 'Update' : 'Create'}</button>
            <button type="button" onClick={() => setShowForm(false)} className="px-6 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
          </div>
        </form>
      )}

      {tab === 'directory' ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Manager</th>
              </tr>
            </thead>
            <tbody>
              {directory.map((u) => (
                <tr key={u.id} className="border-t border-slate-700">
                  <td className="px-4 py-3">{u.firstName} {u.lastName}</td>
                  <td className="px-4 py-3 text-slate-400 text-sm">{u.email}</td>
                  <td className="px-4 py-3"><span className={`px-2 py-1 rounded text-xs font-semibold ${u.role === 'TECHNICIAN' ? 'bg-purple-500/20 text-purple-400' : u.role === 'COMPANY_ADMIN' ? 'bg-orange-500/20 text-orange-400' : 'bg-blue-500/20 text-blue-400'}`}>{u.role}</span></td>
                  <td className="px-4 py-3 text-sm">{u.department?.name || '-'}</td>
                  <td className="px-4 py-3 text-sm">{u.designation?.name || '-'}</td>
                  <td className="px-4 py-3 text-sm">{u.branch?.name || '-'}</td>
                  <td className="px-4 py-3 text-sm">{u.manager ? `${u.manager.firstName} ${u.manager.lastName}` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item: any) => (
            <div key={item.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-lg">{item.name}</h3>
                  {item.description && <p className="text-sm text-slate-400 mt-1">{item.description}</p>}
                  {item.address && <p className="text-sm text-slate-400 mt-1">📍 {item.address}, {item.city}</p>}
                  <p className="text-xs text-slate-500 mt-2">{item._count?.users || 0} employees</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(item)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Edit</button>
                  <button onClick={() => handleDelete(item.id)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
