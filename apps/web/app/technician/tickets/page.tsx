'use client';
import { useEffect, useState } from 'react';
import LiveChat from '../../../components/LiveChat';

export default function TechnicianTickets() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const getToken = () => localStorage.getItem('token');

  const fetchTickets = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    try {
      const [tRes, pRes] = await Promise.all([
        fetch('/api/tickets', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/auth/profile', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const tData = await tRes.json();
      const pData = await pRes.json();
      setTickets(Array.isArray(tData) ? tData : []);
      if (pData && pData.user) setCurrentUser(pData.user);
    } catch {
      // keep the old list if a refresh fails
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
    const iv = setInterval(() => { if (!document.hidden) fetchTickets(); }, 30000);
    return () => clearInterval(iv);
  }, []);

  const openDetails = async (id: string) => {
    const token = getToken();
    const res = await fetch(`/api/tickets/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    setSelected(await res.json());
  };

  const updateStatus = async (ticketId: string, status: string) => {
    const token = getToken();
    await fetch(`/api/tickets/${ticketId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    fetchTickets();
    if (selected) openDetails(selected.id);
  };

  const getStatusColor = (s: string) => s === 'OPEN' ? 'bg-blue-500/20 text-blue-400' : s === 'IN_PROGRESS' ? 'bg-yellow-500/20 text-yellow-400' : s === 'RESOLVED' ? 'bg-green-500/20 text-green-400' : 'bg-slate-500/20 text-slate-400';
  const getPriorityColor = (p: string) => p === 'URGENT' ? 'bg-red-500/20 text-red-400' : p === 'HIGH' ? 'bg-orange-500/20 text-orange-400' : p === 'MEDIUM' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-blue-500/20 text-blue-400';

  return (
    <div className="p-4 md:p-8">
      <h2 className="text-2xl md:text-3xl font-bold mb-6">Assigned Tickets</h2>
      {loading ? <p className="text-slate-400">Loading...</p> : tickets.length === 0 ? <p className="text-slate-400">No tickets assigned.</p> : (
        <>
          <div className="hidden md:block bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-700">
                <tr>
                  <th className="px-6 py-3">Ticket #</th>
                  <th className="px-6 py-3">Subject</th>
                  <th className="px-6 py-3">Priority</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id} className="border-t border-slate-700">
                    <td className="px-6 py-4 font-mono text-sm">{t.ticketNumber}</td>
                    <td className="px-6 py-4">{t.subject}</td>
                    <td className="px-6 py-4"><span className={`px-2 py-1 rounded text-xs font-semibold ${getPriorityColor(t.priority)}`}>{t.priority}</span></td>
                    <td className="px-6 py-4"><span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusColor(t.status)}`}>{t.status}</span></td>
                    <td className="px-6 py-4">
                      <button onClick={() => openDetails(t.id)} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">💬 Chat</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {tickets.map((t) => (
              <div key={t.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
                <div className="flex justify-between items-start gap-3 mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold break-words">{t.subject}</p>
                    <p className="text-xs text-slate-500 font-mono">{t.ticketNumber}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ${getStatusColor(t.status)}`}>{t.status}</span>
                </div>
                <div className="flex flex-wrap gap-2 mb-3">
                  <span className={`px-2 py-1 rounded text-xs font-semibold ${getPriorityColor(t.priority)}`}>{t.priority}</span>
                </div>
                <button onClick={() => openDetails(t.id)} className="w-full px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded text-sm font-semibold">💬 Open Chat</button>
              </div>
            ))}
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
            <div className="mb-4">
              <p className="text-sm text-slate-400 mb-2">Change Status:</p>
              <div className="flex gap-2 flex-wrap">
                {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
                  <button key={s} onClick={() => updateStatus(selected.id, s)} className={`px-3 py-1 rounded text-xs font-semibold ${selected.status === s ? getStatusColor(s) : 'bg-slate-700 hover:bg-slate-600'}`}>{s}</button>
                ))}
              </div>
            </div>
            <LiveChat
              ticketId={selected.id}
              userId={currentUser.userId}
              userName={currentUser.email}
            />
          </div>
        </div>
      )}
    </div>
  );
}