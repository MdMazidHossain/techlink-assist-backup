'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useModules } from '../lib/useModules';

const POLL_MS = 3000;
const MAX_LEN = 2000;

type ChatMsg = {
  id: string;
  ticketId: string;
  senderId: string;
  senderName: string;
  message: string;
  isRead?: boolean;
  createdAt: string;
};

function errorFrom(body: any, fallback: string): string {
  if (body && body.message) return Array.isArray(body.message) ? body.message.join(', ') : String(body.message);
  return fallback;
}

function stamp(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? t : d.toLocaleDateString([], { day: '2-digit', month: 'short' }) + ' ' + t;
}

function LiveChatInner({ ticketId, userId, userName }: { ticketId: string; userId?: string; userName?: string }) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [text, setText] = useState('');
  const [firstLoad, setFirstLoad] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef(true);
  const lastKeyRef = useRef('');

  const load = useCallback(async () => {
    if (!ticketId) return;
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    try {
      const res = await fetch('/api/chat/messages/' + ticketId, {
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
      });
      if (!res.ok) {
        let body: any = null;
        try { body = await res.json(); } catch (e) { body = null; }
        throw new Error(errorFrom(body, 'Could not load chat (' + res.status + ')'));
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        const key = data.length + ':' + (data.length ? data[data.length - 1].id : '');
        if (key !== lastKeyRef.current) {
          lastKeyRef.current = key;
          setMessages(data);
        }
      }
      setError('');
    } catch (e: any) {
      setError(e && e.message ? e.message : 'Could not load chat');
    } finally {
      setFirstLoad(false);
    }
  }, [ticketId]);

  useEffect(() => {
    setMessages([]);
    setText('');
    setError('');
    setFirstLoad(true);
    lastKeyRef.current = '';
    stickRef.current = true;
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, POLL_MS);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVisible); };
  }, [ticketId, load]);

  useEffect(() => {
    const el = listRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
  };

  const send = async () => {
    const msg = text.trim();
    if (!msg || sending) return;
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/chat/messages/' + ticketId, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg }),
      });
      let body: any = null;
      try { body = await res.json(); } catch (e) { body = null; }
      if (!res.ok) throw new Error(errorFrom(body, 'Message could not be sent (' + res.status + ')'));
      setText('');
      stickRef.current = true;
      if (body && body.id) {
        setMessages((prev) => (prev.some((m) => m.id === body.id) ? prev : [...prev, body]));
      }
      load();
    } catch (e: any) {
      setError(e && e.message ? e.message : 'Message could not be sent');
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="mt-6 bg-slate-900 border border-slate-700 rounded-xl overflow-hidden text-white">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 bg-slate-800">
        <h4 className="font-semibold">💬 Live Chat</h4>
        <span className={'text-xs ' + (error ? 'text-red-400' : firstLoad ? 'text-slate-400' : 'text-green-400')}>
          {error ? '● Connection problem, retrying...' : firstLoad ? 'Connecting...' : '● Live'}
        </span>
      </div>

      <div ref={listRef} onScroll={onScroll} className="h-72 overflow-y-auto p-4 space-y-3">
        {!firstLoad && messages.length === 0 && !error && (
          <p className="text-sm text-slate-500 text-center mt-8">No messages yet. Say hello!</p>
        )}
        {messages.map((m) => {
          const mine = !!userId && m.senderId === userId;
          return (
            <div key={m.id} className={'flex ' + (mine ? 'justify-end' : 'justify-start')}>
              <div className={'max-w-[80%] rounded-xl px-3 py-2 ' + (mine ? 'bg-blue-600' : 'bg-slate-700')}>
                {!mine && <p className="text-xs font-semibold text-blue-300 mb-0.5">{m.senderName}</p>}
                <p className="text-sm whitespace-pre-wrap break-words">{m.message}</p>
                <p className="text-[10px] text-slate-300/70 mt-1 text-right">{stamp(m.createdAt)}</p>
              </div>
            </div>
          );
        })}
      </div>

      {error && <div className="px-4 py-2 text-xs text-red-400 bg-red-500/10 border-t border-red-500/30">{error}</div>}

      <div className="flex gap-2 p-3 border-t border-slate-700 bg-slate-800">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={MAX_LEN}
          rows={1}
          placeholder={userName ? 'Type a message as ' + userName + '...' : 'Type a message...'}
          className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white resize-none focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={send}
          disabled={sending || !text.trim()}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold disabled:opacity-50"
        >
          {sending ? 'Sending...' : 'Send'}
        </button>
      </div>
    </div>
  );
}


export default function LiveChat(props: { ticketId: string; userId?: string; userName?: string }) {
  const { has } = useModules();
  if (!has('LIVE_CHAT')) return null;
  return <LiveChatInner {...props} />;
}