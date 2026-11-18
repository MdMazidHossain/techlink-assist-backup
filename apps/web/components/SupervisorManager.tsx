'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

export default function SupervisorManager() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    try {
      const d = await api('/supervisors');
      setItems(Array.isArray(d) ? d : []);
    } catch (e: any) {
      setErr(e.message || 'Failed to load supervisors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const add = async () => {
    setErr('');
    setMsg('');
    if (!name.trim()) { setErr('Supervisor name is required'); return; }
    if (!email.trim()) { setErr('Supervisor email is required'); return; }
    setSaving(true);
    try {
      await api('/supervisors', { method: 'POST', body: JSON.stringify({ name: name.trim(), email: email.trim() }) });
      setMsg('Supervisor added');
      setName('');
      setEmail('');
      setOpen(false);
      await load();
    } catch (e: any) {
      setErr(e.message || 'Failed to add supervisor');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: any) => {
    if (!confirm('Delete supervisor "' + s.name + '"? Past leave requests keep their history.')) return;
    setErr('');
    setMsg('');
    try {
      await api('/supervisors/' + s.id, { method: 'DELETE' });
      setMsg('Supervisor deleted');
      await load();
    } catch (e: any) {
      setErr(e.message || 'Failed to delete supervisor');
    }
  };

  const inputCls = 'w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white';

  return (
    <div className="mt-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <div>
          <h3 className="text-xl md:text-2xl font-bold text-white">Supervisors</h3>
          <p className="text-slate-400 text-sm mt-1">Employees choose one of these supervisors when they apply for leave. A supervisor needs a user account with the same email to log in and approve.</p>
        </div>
        <button onClick={() => { setErr(''); setMsg(''); setOpen(true); }} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-white">+ Add Supervisor</button>
      </div>

      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3 text-white">Name</th>
                <th className="px-4 py-3 text-white">Email</th>
                <th className="px-4 py-3 text-white">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr><td colSpan={3} className="px-4 py-6 text-slate-400 text-center">No supervisors yet.</td></tr>
              )}
              {items.map((s) => (
                <tr key={s.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-sm text-white">{s.name}</td>
                  <td className="px-4 py-3 text-sm text-slate-300">{s.email}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => remove(s)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold text-white">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4 text-white">Add Supervisor</h3>
            {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
            <label className="block text-sm font-medium mb-2 text-white">Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Supervisor name" className={inputCls + ' mb-4'} />
            <label className="block text-sm font-medium mb-2 text-white">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="supervisor@company.com" className={inputCls + ' mb-5'} />
            <div className="flex gap-2">
              <button onClick={add} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold text-white disabled:opacity-50">{saving ? 'Saving...' : 'Add'}</button>
              <button onClick={() => setOpen(false)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold text-white">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}