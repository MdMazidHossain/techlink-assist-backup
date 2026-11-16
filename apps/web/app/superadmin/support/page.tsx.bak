'use client';
import { useEffect, useState } from 'react';

export default function SupportPage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [filter, setFilter] = useState('all');

  const getToken = () => localStorage.getItem('token');

  const fetchTickets = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    try {
      const res = await fetch('/api/support/all-tickets', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setTickets(Array.isArray(data) ? data : []);
    } catch { setTickets([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchTickets(); }, []);

  const openTicket = async (id: string) => {
    const token = getToken();
    const res = await fetch(`/api/support/tickets/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    setSelected(await res.json());
    setReply('');
  };

  const sendReply = async () => {
    if (!reply.trim() || !selected) return;
    const token = getToken();
    await fetch(`/api/support/tickets/${selected.id}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: reply }),
    });
    setReply('');
    openTicket(selected.id);
    fetchTickets();
  };

  const updateStatus = async (id: string, status: string) => {
    const token = getToken();
    await fetch(`/api/support/tickets/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    fetchTickets();
    if (selected) openTicket(selected.id);
  };

  const getStatusColor = (s: string) => {
    if (s === 'OPEN') return 'bg-blue-500/20 text-blue-400';
    if (s === 'IN_PROGRESS') return 'bg-yellow-500/20 text-yellow-400';
    if (s === 'RESOLVED') return 'bg-green-500/20 text-green-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  const getPriorityColor = (p: string) => {
    if (p === 'URGENT') return 'bg-red-500/20 text-red-400';
    if (p === 'HIGH') return 'bg-orange-500/20 text-orange-400';
    if (p === 'MEDIUM') return 'bg-yellow-500/20 text-yellow-400';
    return 'bg-blue-500/20 text-blue-400';
  };

  const filteredTickets = filter === 'all' ? tickets : tickets.filter((t: any) => t.status === filter);
  const openCount = tickets.filter((t: any) => t.status === 'OPEN').length;

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">Support Tickets</h2>
          <p className="text-slate-400 text-sm mt-1">Tenant Support Requests</p>
        </div>
        {openCount > 0 && (
          <span className="bg-red-500/20 text-red-400 px-3 py-1 rounded-lg font-semibold text-sm">
            🔔 {openCount} Open
          </span>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto">
        {[
          { key: 'all', label: 'All' },
          { key: 'OPEN', label: 'Open' },
          { key: 'IN_PROGRESS', label: 'In Progress' },
          { key: 'RESOLVED', label: 'Resolved' },
          { key: 'CLOSED', label: 'Closed' },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-1 rounded-lg text-sm font-semibold whitespace-nowrap ${filter === f.key ? 'bg-yellow-600' : 'bg-slate-700 hover:bg-slate-600'}`}
          >
            {f.label} ({f.key === 'all' ? tickets.length : tickets.filter((t: any) => t.status === f.key).length})
          </button>
        ))}
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : filteredTickets.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400 mb-2">No support tickets.</p>
          <p className="text-sm text-slate-500">Support tickets from tenants will appear here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTickets.map((t: any) => (
            <div key={t.id} onClick={() => openTicket(t.id)} className="bg-slate-800 border border-slate-700 rounded-xl p-4 hover:border-yellow-500 transition cursor-pointer">
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1">
                  <p className="font-semibold">{t.subject}</p>
                  <p className="text-xs text-slate-500">
                    {t.tenant?.name} • {t.userEmail}
                  </p>
                </div>
                <div className="flex gap-2">
                  <span className={`px-2 py-1 rounded text-xs font-semibold ${getPriorityColor(t.priority)}`}>{t.priority}</span>
                  <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusColor(t.status)}`}>{t.status}</span>
                </div>
              </div>
              <p className="text-sm text-slate-400 line-clamp-2">{t.description}</p>
              <p className="text-xs text-slate-500 mt-2">💬 {t.messages?.length || 0} messages • {new Date(t.createdAt).toLocaleString()}</p>
            </div>
          ))}
        </div>
      )}

      {/* Ticket Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">{selected.subject}</h3>
                <p className="text-sm text-slate-400">
                  {selected.tenant?.name} • {selected.userEmail}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white text-2xl">✕</button>
            </div>

            <div className="flex gap-2 mb-4 flex-wrap">
              <span className={`px-2 py-1 rounded text-xs font-semibold ${getPriorityColor(selected.priority)}`}>{selected.priority}</span>
              <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusColor(selected.status)}`}>{selected.status}</span>
            </div>

            <div className="bg-slate-900 rounded-lg p-4 mb-4">
              <p className="text-xs text-slate-500 mb-2">Original Message:</p>
              <p className="text-sm">{selected.description}</p>
            </div>

            {/* Status Change */}
            <div className="mb-4">
              <p className="text-sm text-slate-400 mb-2">Change Status:</p>
              <div className="flex gap-2 flex-wrap">
                {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
                  <button
                    key={s}
                    onClick={() => updateStatus(selected.id, s)}
                    className={`px-3 py-1 rounded text-xs font-semibold ${selected.status === s ? getStatusColor(s) : 'bg-slate-700 hover:bg-slate-600'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages */}
            <h4 className="font-semibold mb-2">💬 Conversation ({selected.messages?.length || 0})</h4>
            <div className="space-y-2 mb-4 max-h-60 overflow-y-auto bg-slate-900 rounded-lg p-3">
              {selected.messages?.length === 0 ? <p className="text-slate-500 text-sm">No messages yet</p> : selected.messages?.map((m: any) => (
                <div key={m.id} className={`p-3 rounded-lg ${m.senderRole === 'SUPER_ADMIN' ? 'bg-yellow-500/10 ml-8' : 'bg-slate-800 mr-8'}`}>
                  <p className="text-xs font-semibold mb-1">
                    {m.senderRole === 'SUPER_ADMIN' ? '👑 ' : '👤 '}{m.senderName}
                  </p>
                  <p className="text-sm">{m.message}</p>
                  <p className="text-xs text-slate-500 mt-1">{new Date(m.createdAt).toLocaleString()}</p>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Type your reply..."
                className="flex-1 px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg"
                onKeyPress={(e) => e.key === 'Enter' && sendReply()}
              />
              <button onClick={sendReply} className="px-4 py-2 bg-yellow-600 hover:bg-yellow-500 rounded-lg font-semibold">Send</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
