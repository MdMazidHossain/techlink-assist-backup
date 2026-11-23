'use client';
import { useEffect, useState } from 'react';
import SearchBar from '../../../components/SearchBar';

const ASSET_TYPES = [
  { value: 'LAPTOP', label: 'Laptop' }, { value: 'DESKTOP', label: 'Desktop' },
  { value: 'PRINTER', label: 'Printer' }, { value: 'SERVER', label: 'Server' },
  { value: 'ROUTER', label: 'Router' }, { value: 'SWITCH', label: 'Switch' },
  { value: 'FIREWALL', label: 'Firewall' }, { value: 'MONITOR', label: 'Monitor' },
  { value: 'PROJECTOR', label: 'Projector' }, { value: 'CCTV', label: 'CCTV Camera' },
  { value: 'UPS', label: 'UPS' }, { value: 'PHONE', label: 'IP Phone' },
  { value: 'TABLET', label: 'Tablet' }, { value: 'OTHER', label: 'Other' },
];

export default function AssetsPage() {
  const [assets, setAssets] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [newNote, setNewNote] = useState('');
  const [formData, setFormData] = useState({ name: '', type: 'LAPTOP', serialNumber: '' });
  const [assignTo, setAssignTo] = useState<string>('');
  const [assignNotes, setAssignNotes] = useState('');
  const [activeTab, setActiveTab] = useState<'details' | 'assign' | 'history' | 'notes'>('details');
  const [search, setSearch] = useState('');
  const [fType, setFType] = useState('');
  const [fStatus, setFStatus] = useState('');

  const getToken = () => localStorage.getItem('token');

  const fetchAll = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [a, u] = await Promise.all([
        fetch('/api/assets?search=' + encodeURIComponent(search) + '&type=' + fType + '&status=' + fStatus, { headers }).then(r => r.json()),
        fetch('/api/users', { headers }).then(r => r.json()),
      ]);
      setAssets(Array.isArray(a) ? a : []);
      setUsers(Array.isArray(u) ? u.filter((x: any) => x.role !== 'SUPER_ADMIN') : []);
    } catch { setAssets([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, [search, fType, fStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    const res = await fetch('/api/assets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(formData),
    });
    if (res.ok) {
      setShowForm(false);
      setFormData({ name: '', type: 'LAPTOP', serialNumber: '' });
      fetchAll();
    }
  };

  const openDetails = async (asset: any) => {
    setSelected(asset);
    setActiveTab('details');
    setAssignTo(asset.assignedToId || '');
    setAssignNotes('');
    const token = getToken();
    const [notesRes, histRes] = await Promise.all([
      fetch(`/api/assets/${asset.id}/notes`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
      fetch(`/api/assets/${asset.id}/history`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()),
    ]);
    setNotes(Array.isArray(notesRes) ? notesRes : []);
    setHistory(Array.isArray(histRes) ? histRes : []);
  };

  const handleAssign = async () => {
    const token = getToken();
    const res = await fetch(`/api/assets/${selected.id}/assign`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ assignedToId: assignTo || null, notes: assignNotes }),
    });
    if (res.ok) {
      const updated = await res.json();
      setSelected(updated);
      setAssignNotes('');
      alert('✅ Assignment updated!');
      fetchAll();
      // Reload history
      const histRes = await fetch(`/api/assets/${selected.id}/history`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json());
      setHistory(Array.isArray(histRes) ? histRes : []);
    }
  };

  const addNote = async () => {
    if (!newNote.trim() || !selected) return;
    const token = getToken();
    await fetch(`/api/assets/${selected.id}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: newNote }),
    });
    setNewNote('');
    const notesRes = await fetch(`/api/assets/${selected.id}/notes`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json());
    setNotes(Array.isArray(notesRes) ? notesRes : []);
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Assets</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">
          {showForm ? 'Cancel' : '+ Add Asset'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input type="text" placeholder="Asset Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <select value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
              {ASSET_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <input type="text" placeholder="Serial Number" value={formData.serialNumber} onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
          </div>
          <button type="submit" className="mt-4 px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">Save Asset</button>
        </form>
      )}

      <div className="flex flex-wrap gap-2 items-center mb-4">
        <SearchBar onSearch={setSearch} placeholder="Search asset name, serial number, or assigned user..." />
        <select value={fType} onChange={(e) => setFType(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
          <option value="">All Types</option>
          {ASSET_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
          <option value="">All Status</option>
          <option value="IN_USE">In Use</option>
          <option value="IN_STORAGE">In Storage</option>
          <option value="UNDER_MAINTENANCE">Under Maintenance</option>
          <option value="RETIRED">Retired</option>
        </select>
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : assets.length === 0 ? <p className="text-slate-400">{(search || fType || fStatus) ? 'No results found' : 'No assets found.'}</p> : (
        <>
        <div className="hidden md:block bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Serial</th>
                <th className="px-6 py-3">Assigned To</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id} className="border-t border-slate-700">
                  <td className="px-6 py-4">{a.name}</td>
                  <td className="px-6 py-4">{a.type}</td>
                  <td className="px-6 py-4 font-mono text-sm">{a.serialNumber || 'N/A'}</td>
                  <td className="px-6 py-4">
                    {a.assignedTo ? (
                      <div>
                        <p className="text-sm font-medium">{a.assignedTo.firstName} {a.assignedTo.lastName}</p>
                        <p className="text-xs text-slate-500">{a.assignedTo.email}</p>
                      </div>
                    ) : (
                      <span className="text-sm text-slate-500">Unassigned</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                      a.status === 'IN_USE' ? 'bg-green-500/20 text-green-400' :
                      a.status === 'IN_STORAGE' ? 'bg-blue-500/20 text-blue-400' :
                      a.status === 'UNDER_MAINTENANCE' ? 'bg-yellow-500/20 text-yellow-400' :
                      'bg-slate-500/20 text-slate-400'
                    }`}>{a.status}</span>
                  </td>
                  <td className="px-6 py-4">
                    <button onClick={() => openDetails(a)} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Manage</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="md:hidden space-y-3">
          {assets.map((a) => (
            <div key={a.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex justify-between items-start gap-3 mb-2">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{a.name}</p>
                  <p className="text-xs text-slate-400">{a.type} • <span className="font-mono">{a.serialNumber || 'N/A'}</span></p>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                  a.status === 'IN_USE' ? 'bg-green-500/20 text-green-400' :
                  a.status === 'IN_STORAGE' ? 'bg-blue-500/20 text-blue-400' :
                  a.status === 'UNDER_MAINTENANCE' ? 'bg-yellow-500/20 text-yellow-400' :
                  'bg-slate-500/20 text-slate-400'
                }`}>{a.status}</span>
              </div>
              <p className="text-sm text-slate-300 mb-3">
                {a.assignedTo ? a.assignedTo.firstName + ' ' + a.assignedTo.lastName : <span className="text-slate-500">Unassigned</span>}
              </p>
              <button onClick={() => openDetails(a)} className="w-full px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded text-sm font-semibold">Manage</button>
            </div>
          ))}
        </div>
      </>
      )}

      {selected && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">{selected.name}</h3>
                <p className="text-sm text-slate-400">{selected.type} • {selected.serialNumber || 'No SN'}</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white text-2xl">✕</button>
            </div>

            <div className="flex gap-2 mb-4 border-b border-slate-700 overflow-x-auto whitespace-nowrap">
              {[
                { key: 'details', label: '📋 Details' },
                { key: 'assign', label: '👤 Assign' },
                { key: 'history', label: '📜 History' },
                { key: 'notes', label: '📝 Notes' },
              ].map((t) => (
                <button key={t.key} onClick={() => setActiveTab(t.key as any)} className={`px-3 py-2 text-sm font-semibold ${activeTab === t.key ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400 hover:text-white'}`}>
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === 'details' && (
              <div className="space-y-2 text-sm">
                <p><span className="text-slate-400">Type:</span> {selected.type}</p>
                <p><span className="text-slate-400">Serial:</span> {selected.serialNumber || 'N/A'}</p>
                <p><span className="text-slate-400">Status:</span> {selected.status}</p>
                <p><span className="text-slate-400">Assigned To:</span> {selected.assignedTo ? `${selected.assignedTo.firstName} ${selected.assignedTo.lastName}` : 'Unassigned'}</p>
                <p><span className="text-slate-400">Created:</span> {new Date(selected.createdAt).toLocaleString()}</p>
              </div>
            )}

            {activeTab === 'assign' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Assign to Employee</label>
                  <select value={assignTo} onChange={(e) => setAssignTo(e.target.value)} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
                    <option value="">-- Unassign --</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.email}) - {u.role}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Notes (optional)</label>
                  <textarea value={assignNotes} onChange={(e) => setAssignNotes(e.target.value)} rows={2} placeholder="e.g. Handed over on 2026-01-15" className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
                </div>
                <button onClick={handleAssign} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">
                  {assignTo ? '📤 Assign Asset' : '📥 Unassign Asset'}
                </button>
              </div>
            )}

            {activeTab === 'history' && (
              <div className="space-y-2">
                {history.length === 0 ? <p className="text-slate-500 text-sm">No history yet.</p> : history.map((h: any) => (
                  <div key={h.id} className="bg-slate-900 p-3 rounded-lg">
                    <div className="flex justify-between">
                      <span className={`text-xs font-semibold ${h.action === 'ASSIGNED' ? 'text-green-400' : 'text-yellow-400'}`}>{h.action}</span>
                      <span className="text-xs text-slate-500">{new Date(h.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-sm mt-1">{h.notes || (h.assignedName ? `To ${h.assignedName}` : 'Unassigned')}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'notes' && (
              <div>
                <div className="space-y-2 mb-4 max-h-60 overflow-y-auto">
                  {notes.length === 0 ? <p className="text-slate-500 text-sm">No notes yet.</p> : notes.map((n: any) => (
                    <div key={n.id} className="bg-slate-900 p-3 rounded-lg">
                      <p className="text-sm">{n.message}</p>
                      <p className="text-xs text-slate-500 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input type="text" value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Add a note..." className="flex-1 px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
                  <button onClick={addNote} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">Add</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

