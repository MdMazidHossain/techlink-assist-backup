'use client';
import { useEffect, useState } from 'react';
import SearchBar from '../../../components/SearchBar';
import LiveChat from '../../../components/LiveChat';
import SLATimer from '../../../components/SLATimer';

export default function TicketsPage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fPriority, setFPriority] = useState('');
  const [fTarget, setFTarget] = useState('');
  const [deptNames, setDeptNames] = useState<string[]>([]);
  useEffect(() => {
    const tk = localStorage.getItem('token');
    if (!tk) return;
    fetch('/api/tickets/departments', { headers: { Authorization: 'Bearer ' + tk } })
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d)) setDeptNames(d.map((x: any) => String(x.name))); })
      .catch(() => {});
  }, []);
  const [formData, setFormData] = useState({
    subject: '', description: '', priority: 'MEDIUM', createdForEmployeeId: '', assignedToId: '', target: 'IT',
    slaType: 'priority', customSlaHours: '',
  });

  const getToken = () => localStorage.getItem('token');

  const fetchData = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    try {
      const [tRes, uRes, profRes] = await Promise.all([
        fetch('/api/tickets?search=' + encodeURIComponent(search) + '&status=' + fStatus + '&priority=' + fPriority + '&target=' + encodeURIComponent(fTarget), { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/auth/profile', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const tData = await tRes.json();
      const uData = await uRes.json();
      const profData = await profRes.json();
      setTickets(Array.isArray(tData) ? tData : []);
      setAllUsers(Array.isArray(uData) ? uData : []);
      setCurrentUser(profData.user);
    } catch (err) {
      console.error(err);
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [search, fStatus, fPriority, fTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.createdForEmployeeId) { alert('Please select who this ticket is for'); return; }
    
    const token = getToken();
    const body: any = {
      subject: formData.subject,
      description: formData.description,
      priority: formData.priority,
      createdForEmployeeId: formData.createdForEmployeeId,
      assignedToId: formData.assignedToId || null,
      target: formData.target,
      category: 'General',
    };
    
    if (formData.slaType === 'custom' && formData.customSlaHours) {
      body.customSlaHours = parseInt(formData.customSlaHours);
    }
    
    const res = await fetch('/api/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setShowForm(false);
      setFormData({ subject: '', description: '', priority: 'MEDIUM', createdForEmployeeId: '', assignedToId: '', target: 'IT', slaType: 'priority', customSlaHours: '' });
      fetchData();
      alert('✅ Ticket created!');
    } else {
      alert('Failed to create ticket');
    }
  };

  const assignTicket = async (ticketId: string, assignedToId: string) => {
    const token = getToken();
    await fetch(`/api/tickets/${ticketId}/assign`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ assignedToId }),
    });
    fetchData();
    alert('✅ Assigned!');
  };

  const updateStatus = async (ticketId: string, status: string) => {
    const token = getToken();
    const res = await fetch(`/api/tickets/${ticketId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      fetchData();
      if (selected) openDetails(selected.id);
      alert(`✅ Status changed to ${status}`);
    }
  };

  const openDetails = async (ticketId: string) => {
    const token = getToken();
    const res = await fetch(`/api/tickets/${ticketId}`, { headers: { Authorization: `Bearer ${token}` } });
    setSelected(await res.json());
  };

  const getPriorityColor = (p: string) => {
    if (p === 'URGENT') return 'bg-red-500/20 text-red-400';
    if (p === 'HIGH') return 'bg-orange-500/20 text-orange-400';
    if (p === 'MEDIUM') return 'bg-yellow-500/20 text-yellow-400';
    return 'bg-blue-500/20 text-blue-400';
  };

  const getStatusColor = (s: string) => {
    if (s === 'OPEN') return 'bg-blue-500/20 text-blue-400';
    if (s === 'IN_PROGRESS') return 'bg-yellow-500/20 text-yellow-400';
    if (s === 'RESOLVED') return 'bg-green-500/20 text-green-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  const getTargetBadge = (t: string) => {
    if (t === 'IT') return { label: '🖥️ IT', color: 'bg-blue-500/20 text-blue-400' };
    if (t === 'HR') return { label: '👥 HR', color: 'bg-purple-500/20 text-purple-400' };
    if (t === 'ADMIN') return { label: '⚙️ Admin', color: 'bg-orange-500/20 text-orange-400' };
    return { label: t || 'Unknown', color: 'bg-slate-500/20 text-slate-400' };
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Tickets</h2>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm">
          {showForm ? 'Cancel' : '+ New Ticket'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mb-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Ticket For *</label>
              <select value={formData.createdForEmployeeId} onChange={(e) => setFormData({ ...formData, createdForEmployeeId: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
                <option value="">-- Select User --</option>
                {allUsers.map((u: any) => (
                  <option key={u.id} value={u.id}>{u.firstName} {u.lastName} ({u.email}) - {u.role}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Send To (Department) *</label>
              <select value={formData.target} onChange={(e) => setFormData({ ...formData, target: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
                <option value="IT">🖥️ IT Support</option>
                <option value="HR">👥 HR Department</option>
                <option value="ADMIN">⚙️ Admin</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Assign To (Optional)</label>
            <select value={formData.assignedToId} onChange={(e) => setFormData({ ...formData, assignedToId: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
              <option value="">-- Assign Later --</option>
              {allUsers.map((u: any) => (
                <option key={u.id} value={u.id}>{u.firstName} {u.lastName} - {u.role}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Subject *</label>
            <input type="text" value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Description *</label>
            <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} required rows={4} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Priority</label>
              <select value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">SLA / Time Limit</label>
              <select value={formData.slaType} onChange={(e) => setFormData({ ...formData, slaType: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
                <option value="priority">Auto (Based on Priority)</option>
                <option value="custom">Custom Hours</option>
              </select>
            </div>
          </div>

          {formData.slaType === 'custom' && (
            <div>
              <label className="block text-sm font-medium mb-2">Custom SLA (Hours)</label>
              <select value={formData.customSlaHours} onChange={(e) => setFormData({ ...formData, customSlaHours: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
                <option value="">-- Select Time --</option>
                <option value="1">1 hour</option>
                <option value="2">2 hours</option>
                <option value="3">3 hours</option>
                <option value="4">4 hours</option>
                <option value="6">6 hours</option>
                <option value="8">8 hours (1 work day)</option>
                <option value="12">12 hours</option>
                <option value="24">24 hours (1 day)</option>
                <option value="48">48 hours (2 days)</option>
                <option value="72">72 hours (3 days)</option>
                <option value="168">168 hours (1 week)</option>
              </select>
              <p className="text-xs text-slate-500 mt-1">Employee must complete within this time</p>
            </div>
          )}

          <button type="submit" className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">Create Ticket</button>
        </form>
      )}

      <div className="flex flex-wrap gap-2 items-center mb-4">
        <SearchBar onSearch={setSearch} placeholder="Search ticket #, subject, or creator name/email..." />
        <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
          <option value="">All Status</option>
          <option value="OPEN">Open</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
          <option value="CLOSED">Closed</option>
        </select>
        <select value={fPriority} onChange={(e) => setFPriority(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
          <option value="">All Priority</option>
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="URGENT">Urgent</option>
        </select>
        <select value={fTarget} onChange={(e) => setFTarget(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
          <option value="">All Targets</option>
          {Array.from(new Set(['IT', 'HR', 'ADMIN'].concat(deptNames))).map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : tickets.length === 0 ? <p className="text-slate-400">{(search || fStatus || fPriority || fTarget) ? 'No results found' : 'No tickets yet.'}</p> : (
        <>
          <div className="hidden md:block bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-slate-700">
                <tr>
                  <th className="px-4 py-3">Ticket #</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Created By</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">SLA</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => {
                  const target = getTargetBadge(t.target);
                  return (
                    <tr key={t.id} className="border-t border-slate-700">
                      <td className="px-4 py-4 font-mono text-sm">{t.ticketNumber}</td>
                      <td className="px-4 py-4">{t.subject}</td>
                      <td className="px-4 py-4"><span className={`px-2 py-1 rounded text-xs font-semibold ${target.color}`}>{target.label}</span></td>
                      <td className="px-4 py-4 text-sm">{t.createdBy?.firstName} {t.createdBy?.lastName}</td>
                      <td className="px-4 py-4 text-sm">
                        {t.assignedTo ? (
                          <span className="text-purple-400">{t.assignedTo.firstName} {t.assignedTo.lastName}</span>
                        ) : (
                          <select onChange={(e) => assignTicket(t.id, e.target.value)} className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs" defaultValue="">
                            <option value="" disabled>Assign...</option>
                            {allUsers.map((u: any) => (
                              <option key={u.id} value={u.id}>{u.firstName} {u.lastName} - {u.role}</option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-4"><span className={`px-2 py-1 rounded text-xs font-semibold ${getPriorityColor(t.priority)}`}>{t.priority}</span></td>
                      <td className="px-4 py-4"><span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusColor(t.status)}`}>{t.status}</span></td>
                      <td className="px-4 py-4">{t.sla && <SLATimer sla={t.sla} status={t.status} />}</td>
                      <td className="px-4 py-4">
                        <button onClick={() => openDetails(t.id)} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">💬 Open</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {tickets.map((t) => {
              const target = getTargetBadge(t.target);
              return (
                <div key={t.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1">
                      <p className="font-semibold">{t.subject}</p>
                      <p className="text-xs text-slate-500 font-mono">{t.ticketNumber}</p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusColor(t.status)}`}>{t.status}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 mb-3">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${target.color}`}>{target.label}</span>
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${getPriorityColor(t.priority)}`}>{t.priority}</span>
                  </div>
                  {t.sla && <div className="mb-3"><SLATimer sla={t.sla} status={t.status} /></div>}
                  <div className="flex justify-between items-center text-xs text-slate-400 mb-3">
                    <span>By: {t.createdBy?.firstName} {t.createdBy?.lastName}</span>
                    <span>{t.assignedTo ? `→ ${t.assignedTo.firstName}` : 'Unassigned'}</span>
                  </div>
                  <button onClick={() => openDetails(t.id)} className="w-full px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded text-sm font-semibold">💬 Open Chat</button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {selected && currentUser && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">{selected.subject}</h3>
                <p className="text-sm text-slate-400 font-mono">{selected.ticketNumber}</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white text-2xl">✕</button>
            </div>
            <p className="text-slate-300 mb-4">{selected.description}</p>
            {selected.sla && (
              <div className="mb-4">
                <p className="text-sm text-slate-400 mb-2">SLA:</p>
                <SLATimer sla={selected.sla} status={selected.status} />
              </div>
            )}
            <div className="mb-4 bg-slate-900 rounded-lg p-4">
              <p className="text-sm font-medium mb-3">🔄 Update Status:</p>
              <div className="flex gap-2 flex-wrap">
                {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
                  <button key={s} onClick={() => updateStatus(selected.id, s)} className={`px-4 py-2 rounded-lg text-sm font-semibold ${selected.status === s ? getStatusColor(s) : 'bg-slate-700 hover:bg-slate-600'}`}>{s}</button>
                ))}
              </div>
            </div>
            <LiveChat ticketId={selected.id} userId={currentUser.userId} userName={currentUser.email} />
          </div>
        </div>
      )}
    </div>
  );
}
