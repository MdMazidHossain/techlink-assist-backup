'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import LiveChat from '../../../../components/LiveChat';

const statusCls = (s: string) =>
  s === 'OPEN' ? 'bg-blue-500/20 text-blue-400'
  : s === 'IN_PROGRESS' ? 'bg-yellow-500/20 text-yellow-400'
  : s === 'RESOLVED' ? 'bg-green-500/20 text-green-400'
  : 'bg-slate-500/20 text-slate-400';

const priorityCls = (p: string) =>
  p === 'URGENT' ? 'bg-red-500/20 text-red-400'
  : p === 'HIGH' ? 'bg-orange-500/20 text-orange-400'
  : p === 'MEDIUM' ? 'bg-yellow-500/20 text-yellow-400'
  : 'bg-blue-500/20 text-blue-400';

export default function EmployeeTicketDetail() {
  const params = useParams();
  const raw = (params as any)?.id;
  const id: string = Array.isArray(raw) ? raw[0] : raw;

  const [ticket, setTicket] = useState<any>(null);
  const [me, setMe] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [tRes, pRes] = await Promise.all([
        fetch(`/api/tickets/${id}`, { headers }),
        fetch('/api/auth/profile', { headers }),
      ]);
      if (tRes.status === 401) { window.location.href = '/login'; return; }
      const t = await tRes.json();
      if (!tRes.ok) { setError(t.message || 'Could not load this ticket'); return; }
      const p = await pRes.json();
      setTicket(t);
      if (p && p.user) setMe(p.user);
      setError('');
    } catch {
      setError('Could not load this ticket');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, 30000);
    return () => clearInterval(iv);
  }, [load]);

  const updateStatus = async (status: string) => {
    const token = localStorage.getItem('token');
    setMsg('');
    try {
      const res = await fetch(`/api/tickets/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setMsg(j.message || 'Could not change status');
        return;
      }
      load();
    } catch {
      setMsg('Could not change status');
    }
  };

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;

  if (!ticket) {
    return (
      <div className="p-4 md:p-8">
        <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error || 'Ticket not found'}</div>
        <Link href="/employee/tickets" className="text-blue-400 hover:text-blue-300 text-sm">← Back to My Tickets</Link>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl">
      <Link href="/employee/tickets" className="text-blue-400 hover:text-blue-300 text-sm">← Back to My Tickets</Link>

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mt-4">
        <div className="flex justify-between items-start gap-3 mb-3">
          <div className="min-w-0">
            <h2 className="text-xl md:text-2xl font-bold break-words">{ticket.subject}</h2>
            <p className="text-xs text-slate-400 font-mono mt-1">{ticket.ticketNumber}</p>
          </div>
          <span className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ${statusCls(ticket.status)}`}>{ticket.status}</span>
        </div>

        <div className="flex flex-wrap gap-2 mb-4 text-xs">
          <span className={`px-2 py-1 rounded font-semibold ${priorityCls(ticket.priority)}`}>{ticket.priority}</span>
          {ticket.target && <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">To: {ticket.target}</span>}
          {ticket.createdBy && <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">From: {ticket.createdBy.firstName} {ticket.createdBy.lastName}</span>}
          {ticket.assignedTo && <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">Assigned: {ticket.assignedTo.firstName} {ticket.assignedTo.lastName}</span>}
        </div>

        <p className="text-slate-300 text-sm whitespace-pre-wrap mb-4">{ticket.description}</p>

        {msg && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

        <div className="mb-4">
          <p className="text-sm text-slate-400 mb-2">Change Status:</p>
          <div className="flex gap-2 flex-wrap">
            {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
              <button
                key={s}
                onClick={() => updateStatus(s)}
                className={`px-3 py-1 rounded text-xs font-semibold ${ticket.status === s ? statusCls(s) : 'bg-slate-700 hover:bg-slate-600'}`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {me && <LiveChat ticketId={ticket.id} userId={me.userId} userName={me.email} />}
      </div>
    </div>
  );
}