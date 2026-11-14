'use client';
import { useEffect, useState } from 'react';
import SupportContactCard from '../../../components/SupportContactCard';
import { useLang } from '../../../lib/i18n';

export default function CompanySupportPage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [formData, setFormData] = useState({ subject: '', description: '', priority: 'MEDIUM' });
  const [reply, setReply] = useState('');
  const { t } = useLang();

  const getToken = () => localStorage.getItem('token');

  const fetchTickets = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    try {
      const res = await fetch('/api/support/my-tickets', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setTickets(Array.isArray(data) ? data : []);
    } catch { setTickets([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchTickets(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    const res = await fetch('/api/support/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(formData),
    });
    if (res.ok) {
      setShowForm(false);
      setFormData({ subject: '', description: '', priority: 'MEDIUM' });
      fetchTickets();
    }
  };

  const openTicket = async (id: string) => {
    const token = getToken();
    const res = await fetch(`/api/support/tickets/${id}`, { headers: { Authorization: `Bearer ${token}` } });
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

  const getStatusColor = (s: string) => s === 'OPEN' ? 'bg-blue-500/20 text-blue-400' : s === 'IN_PROGRESS' ? 'bg-yellow-500/20 text-yellow-400' : s === 'RESOLVED' ? 'bg-green-500/20 text-green-400' : 'bg-slate-500/20 text-slate-400';

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">{t('nav.helpSupport')}</h2>
          <p className="text-slate-400 text-sm mt-1">Contact TechLink Assist Support Team</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm">
          {showForm ? 'Cancel' : '+ New Support Ticket'}
        </button>
      </div>

      <SupportContactCard />

      {showForm && (
        <form onSubmit={handleCreate} className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Subject *</label>
            <input type="text" value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" placeholder="Brief summary of the issue" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Description *</label>
            <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} required rows={5} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" placeholder="Describe your issue in detail..." />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Priority</label>
            <select value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
          <button type="submit" className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">Submit Ticket</button>
        </form>
      )}

      {loading ? <p className="text-slate-400">Loading...</p> : tickets.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400 mb-2">No support tickets yet.</p>
          <p className="text-sm text-slate-500">Click "New Support Ticket" if you need help from TechLink Assist team.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((t: any) => (
            <div key={t.id} onClick={() => openTicket(t.id)} className="bg-slate-800 border border-slate-700 rounded-xl p-4 hover:border-blue-500 transition cursor-pointer">
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1">
                  <p className="font-semibold">{t.subject}</p>
                  <p className="text-xs text-slate-500">{new Date(t.createdAt).toLocaleString()}</p>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusColor(t.status)}`}>{t.status}</span>
              </div>
              <p className="text-sm text-slate-400 line-clamp-2">{t.description}</p>
              <p className="text-xs text-slate-500 mt-2">💬 {t.messages?.length || 0} messages</p>
            </div>
          ))}
        </div>
      )}

      {/* Ticket Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">{selected.subject}</h3>
                <p className="text-sm text-slate-400">{new Date(selected.createdAt).toLocaleString()}</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white text-2xl">✕</button>
            </div>

            <div className="bg-slate-900 rounded-lg p-4 mb-4">
              <p className="text-sm">{selected.description}</p>
            </div>

            <h4 className="font-semibold mb-2">💬 Conversation</h4>
            <div className="space-y-2 mb-4 max-h-60 overflow-y-auto bg-slate-900 rounded-lg p-3">
              {selected.messages?.length === 0 ? <p className="text-slate-500 text-sm">No messages yet</p> : selected.messages?.map((m: any) => (
                <div key={m.id} className={`p-3 rounded-lg ${m.senderRole === 'SUPER_ADMIN' ? 'bg-yellow-500/10 mr-8' : 'bg-slate-800 ml-8'}`}>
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
              <button onClick={sendReply} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">Send</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

