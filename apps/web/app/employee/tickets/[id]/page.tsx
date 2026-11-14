'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

const API = process.env.NEXT_PUBLIC_API_URL ?? '/api';
const STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
const POLL_MS = 4000;

interface ChatMsg {
  id: string;
  senderId: string;
  senderName: string;
  message: string;
  isRead: boolean;
  createdAt: string;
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

function errorText(body: any, fallback: string) {
  if (!body) return fallback;
  if (Array.isArray(body.message)) return body.message.join(', ');
  return body.message || fallback;
}

export default function EmployeeTicketDetail() {
  const params = useParams<{ id: string }>();
  const ticketId = params?.id;

  const [ticket, setTicket] = useState<any>(null);
  const [me, setMe] = useState<{ userId: string; email: string } | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [actionError, setActionError] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const authFetch = useCallback(async (path: string, init: RequestInit = {}) => {
    const token = localStorage.getItem('token');
    if (!token) {
      window.location.href = '/login';
      throw new Error('Not logged in');
    }
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers || {}) },
    });
    if (res.status === 401) {
      window.location.href = '/login';
      throw new Error('Session expired');
    }
    return res;
  }, []);

  const loadTicket = useCallback(async () => {
    const res = await authFetch(`/tickets/${ticketId}`);
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(errorText(data, 'Could not load ticket'));
    setTicket(data);
  }, [authFetch, ticketId]);

  const loadMessages = useCallback(async () => {
    const res = await authFetch(`/chat/messages/${ticketId}`);
    if (!res.ok) return;
    const data = await res.json();
    if (!Array.isArray(data)) return;
    setMessages((prev) => {
      const sameLast = prev.length === data.length && prev[prev.length - 1]?.id === data[data.length - 1]?.id;
      return sameLast ? prev : data;
    });
  }, [authFetch, ticketId]);

  // First load: ticket + profile + messages
  useEffect(() => {
    if (!ticketId) return;
    (async () => {
      try {
        const profileRes = await authFetch('/auth/profile');
        const profile = await profileRes.json();
        setMe(profile.user);
        await loadTicket();
        await loadMessages();
      } catch (e) {
        setPageError(e instanceof Error ? e.message : 'Could not load ticket');
      } finally {
        setLoading(false);
      }
    })();
  }, [ticketId, authFetch, loadTicket, loadMessages]);

  // "Live" chat: poll for new messages
  useEffect(() => {
    if (!ticketId || pageError) return;
    const timer = setInterval(() => {
      if (!document.hidden) loadMessages().catch(() => undefined);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [ticketId, pageError, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = async () => {
    const message = text.trim();
    if (!message || sending) return;
    setSending(true);
    setActionError('');
    try {
      const res = await authFetch(`/chat/messages/${ticketId}`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(errorText(data, 'Could not send message'));
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]));
      setText('');
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Could not send message');
    } finally {
      setSending(false);
    }
  };

  const updateStatus = async (status: string) => {
    setActionError('');
    try {
      const res = await authFetch(`/tickets/${ticketId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(errorText(data, 'Could not update status'));
      await loadTicket();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Could not update status');
    }
  };

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;

  if (pageError || !ticket) {
    return (
      <div className="p-4 md:p-8">
        <div className="bg-red-500/20 border border-red-500 text-red-400 p-4 rounded-lg mb-4">
          {pageError || 'Ticket not found'}
        </div>
        <Link href="/employee/tickets" className="text-blue-400 hover:text-blue-300 text-sm">
          ← Back to My Tickets
        </Link>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl">
      <Link href="/employee/tickets" className="text-blue-400 hover:text-blue-300 text-sm">
        ← Back to My Tickets
      </Link>

      {/* Ticket details */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mt-4 mb-4">
        <div className="flex justify-between items-start gap-3 mb-3">
          <div className="min-w-0">
            <h2 className="text-xl md:text-2xl font-bold text-white break-words">{ticket.subject}</h2>
            <p className="text-xs text-slate-400 font-mono mt-1">{ticket.ticketNumber}</p>
          </div>
          <span className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ${statusColor(ticket.status)}`}>
            {ticket.status}
          </span>
        </div>

        <div className="flex flex-wrap gap-2 mb-4 text-xs">
          <span className={`px-2 py-1 rounded font-semibold ${priorityColor(ticket.priority)}`}>{ticket.priority}</span>
          {ticket.target && <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">To: {ticket.target}</span>}
          <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">
            📅 {new Date(ticket.createdAt).toLocaleString()}
          </span>
        </div>

        <p className="text-slate-300 whitespace-pre-wrap mb-4">{ticket.description}</p>

        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div className="bg-slate-900 rounded-lg p-3">
            <p className="text-slate-400 text-xs mb-1">From</p>
            <p className="text-white">
              {ticket.createdBy ? `${ticket.createdBy.firstName} ${ticket.createdBy.lastName}` : '—'}
            </p>
          </div>
          <div className="bg-slate-900 rounded-lg p-3">
            <p className="text-slate-400 text-xs mb-1">Assigned To</p>
            <p className="text-white">
              {ticket.assignedTo ? `${ticket.assignedTo.firstName} ${ticket.assignedTo.lastName}` : 'Not assigned yet'}
            </p>
          </div>
        </div>
      </div>

      {/* Status update */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mb-4">
        <p className="text-sm font-medium text-white mb-3">🔄 Update Status</p>
        <div className="flex gap-2 flex-wrap">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => updateStatus(s)}
              disabled={ticket.status === s}
              className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                ticket.status === s ? statusColor(s) : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{actionError}</div>
      )}

      {/* Chat */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl">
        <div className="flex items-center justify-between p-3 border-b border-slate-700">
          <h3 className="font-semibold text-white">💬 Chat</h3>
          <span className="text-xs text-slate-400">{messages.length} messages</span>
        </div>

        <div className="p-3 space-y-3 min-h-[260px] max-h-[420px] overflow-y-auto bg-slate-900">
          {messages.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-10">No messages yet. Start the conversation!</p>
          ) : (
            messages.map((m) => {
              const own = m.senderId === me?.userId;
              return (
                <div key={m.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-lg p-3 ${own ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'}`}>
                    {!own && <p className="text-xs font-semibold text-blue-400 mb-1">{m.senderName}</p>}
                    <p className="text-sm whitespace-pre-wrap break-words">{m.message}</p>
                    <p className={`text-xs mt-1 ${own ? 'text-blue-200' : 'text-slate-400'}`}>
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        <div className="border-t border-slate-700 p-3 flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            maxLength={2000}
            placeholder="Type your message..."
            className="flex-1 px-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={sendMessage}
            disabled={sending || !text.trim()}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm text-white disabled:opacity-50"
          >
            {sending ? '...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}