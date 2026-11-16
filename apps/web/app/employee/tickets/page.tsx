'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_URL ?? '/api';

type Tab = 'created' | 'assigned';

interface TicketItem {
  id: string;
  ticketNumber: string;
  subject: string;
  priority: string;
  status: string;
  target?: string | null;
  createdAt: string;
  createdBy?: { firstName: string; lastName: string } | null;
  assignedTo?: { firstName: string; lastName: string } | null;
}

function statusColor(s: string) {
  if (s === 'OPEN') return 'bg-blue-500/20 text-blue-400';
  if (s === 'IN_PROGRESS') return 'bg-yellow-500/20 text-yellow-400';
  if (s === 'RESOLVED') return 'bg-green-500/20 text-green-400';
  return 'bg-slate-500/20 text-slate-400';
}

function priorityColor(p: string) {
  if (p === 'URGENT') return 'bg-red-500/20 text-red-400';
  if (p === 'HIGH') return 'bg-orange-500/20 text-orange-400';
  if (p === 'MEDIUM') return 'bg-yellow-500/20 text-yellow-400';
  return 'bg-blue-500/20 text-blue-400';
}

export default function EmployeeTickets() {
  const [tab, setTab] = useState<Tab>('created');
  const [created, setCreated] = useState<TicketItem[]>([]);
  const [assigned, setAssigned] = useState<TicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => { if (!document.hidden) setTick((n) => n + 1); }, 30000);
    return () => clearInterval(iv);
  }, []);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      window.location.href = '/login';
      return;
    }
    const headers = { Authorization: `Bearer ${token}` };

    const load = async (query: string): Promise<TicketItem[]> => {
      const res = await fetch(`${API}/tickets?${query}`, { headers });
      if (res.status === 401) {
        window.location.href = '/login';
        return [];
      }
      if (!res.ok) throw new Error('Could not load tickets');
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    };

    Promise.all([load('createdByMe=true'), load('assignedToMe=true')])
      .then(([mine, toMe]) => {
        setCreated(mine);
        setAssigned(toMe);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [tick]);

  const list = tab === 'created' ? created : assigned;

  return (
    <div className="p-4 md:p-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl md:text-3xl font-bold text-white">My Tickets</h2>
        <Link href="/employee/new-ticket" className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold text-white">
          + New Ticket
        </Link>
      </div>

      <div className="flex gap-2 mb-6 border-b border-slate-700">
        <button
          onClick={() => setTab('created')}
          className={`px-4 py-2 font-semibold ${tab === 'created' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400'}`}
        >
          📋 My Requests ({created.length})
        </button>
        <button
          onClick={() => setTab('assigned')}
          className={`px-4 py-2 font-semibold ${tab === 'assigned' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400'}`}
        >
          📌 Assigned to Me ({assigned.length})
        </button>
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>
      )}

      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : list.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400">
            {tab === 'created' ? 'You have not created any tickets yet.' : 'No tickets have been assigned to you.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((t) => (
            <div key={t.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex justify-between items-start gap-3 mb-2">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white break-words">{t.subject}</p>
                  <p className="text-xs text-slate-400 font-mono">{t.ticketNumber}</p>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ${statusColor(t.status)}`}>
                  {t.status}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 mb-3 text-xs">
                <span className={`px-2 py-1 rounded font-semibold ${priorityColor(t.priority)}`}>{t.priority}</span>
                {t.target && <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">To: {t.target}</span>}
                <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">
                  📅 {new Date(t.createdAt).toLocaleDateString()}
                </span>
                {tab === 'assigned' && t.createdBy && (
                  <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">
                    From: {t.createdBy.firstName} {t.createdBy.lastName}
                  </span>
                )}
              </div>

              <Link
                href={`/employee/tickets/${t.id}`}
                className="block w-full text-center px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded text-sm font-semibold text-white"
              >
                💬 Open &amp; Chat
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}