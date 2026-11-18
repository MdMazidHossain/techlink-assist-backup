'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';

const API = process.env.NEXT_PUBLIC_API_URL ?? '/api';
const COMPANY_TICKETS = '/company/tickets';
const COMPANY_SUPPORT = '/company/support';

// Decide which page a notification should open
function resolveLink(n: any): string | null {
  if (typeof window === 'undefined') return null;
  const seg = window.location.pathname.split('/')[1] || '';
  const base = '/' + seg;
  const link: string = n.link || '';
  if (link === base || link.startsWith(base + '/')) return link;

  const text = (link + ' ' + (n.type || '') + ' ' + (n.title || '')).toLowerCase();
  if (text.includes('support')) {
    if (base === '/superadmin') return '/superadmin/support';
    if (base === '/company') return COMPANY_SUPPORT;
    return base + '/support';
  }
  if (text.includes('ticket') || text.includes('sla')) {
    if (base === '/superadmin') return '/superadmin/support';
    if (base === '/company') return COMPANY_TICKETS;
    return base + '/tickets';
  }
  return base;
}

export default function NotificationBell() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [mounted, setMounted] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchNotifications = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [listRes, countRes] = await Promise.all([
        fetch(`${API}/notifications`, { headers }),
        fetch(`${API}/notifications/unread-count`, { headers }),
      ]);
      const list = await listRes.json();
      setNotifications(Array.isArray(list) ? list : []);
      const count = await countRes.json();
      setUnreadCount(typeof count === 'number' ? count : Number(count?.count) || 0);
    } catch {}
  }, []);

  useEffect(() => {
    if (!mounted) return;
    fetchNotifications();
    const interval = setInterval(() => { if (!document.hidden) fetchNotifications(); }, 15000);
    const onVisible = () => { if (!document.hidden) fetchNotifications(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
  }, [mounted, fetchNotifications]);

  // Close on outside click (the dropdown panel is rendered in a portal,
  // so both the button and the panel count as "inside")
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (wrapperRef.current && wrapperRef.current.contains(target)) return;
      if (panelRef.current && panelRef.current.contains(target)) return;
      setShowDropdown(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleDropdown = () => {
    const next = !showDropdown;
    setShowDropdown(next);
    if (next) fetchNotifications();
  };

  const handleClick = async (n: any) => {
    const token = localStorage.getItem('token');
    const target = resolveLink(n);

    // Update the screen immediately
    if (!n.isRead) {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    setShowDropdown(false);
    if (target) router.push(target);

    if (!n.isRead && token) {
      try {
        await fetch(`${API}/notifications/${n.id}/read`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {}
      fetchNotifications();
    }
  };

  const markAllAsRead = async () => {
    const token = localStorage.getItem('token');
    setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
    setUnreadCount(0);
    try {
      await fetch(`${API}/notifications/mark-all-read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {}
    fetchNotifications();
  };

  return (
    <div className="relative inline-block" ref={wrapperRef}>
      <button
        onClick={toggleDropdown}
        className="relative p-2 hover:bg-slate-700 rounded-lg transition-colors focus:outline-none"
        aria-label="Notifications"
      >
        <span className="text-xl">{'\u{1F514}'}</span>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-xs rounded-full min-w-[18px] h-[18px] flex items-center justify-center font-bold px-1">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {mounted && showDropdown && createPortal(
        <div
          ref={panelRef}
          className="bg-slate-800 border border-slate-700 rounded-lg shadow-2xl overflow-hidden flex flex-col text-white"
          style={{
            position: 'fixed',
            top: '70px',
            right: '16px',
            width: '340px',
            maxWidth: 'calc(100vw - 32px)',
            maxHeight: '80vh',
            zIndex: 999999,
          }}
        >
          <div className="flex justify-between items-center p-3 border-b border-slate-700 bg-slate-800">
            <span className="font-semibold text-sm">Notifications</span>
            {unreadCount > 0 && (
              <button onClick={markAllAsRead} className="text-xs text-blue-400 hover:text-blue-300">
                Mark all read
              </button>
            )}
          </div>

          <div className="overflow-y-auto overflow-x-hidden flex-1">
            {notifications.length === 0 ? (
              <p className="p-6 text-slate-400 text-sm text-center">No notifications</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleClick(n)}
                  className={`p-3 border-b border-slate-700 cursor-pointer hover:bg-slate-700 transition ${!n.isRead ? 'bg-slate-700/40' : ''}`}
                >
                  <div className="flex items-start gap-2">
                    <span className={`mt-1 flex-shrink-0 text-xs ${!n.isRead ? 'text-blue-400' : 'text-slate-600'}`}>{'\u25CF'}</span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm break-words whitespace-normal leading-tight ${!n.isRead ? 'font-semibold' : 'font-normal text-slate-300'}`}>{n.title}</p>
                      <p className="text-xs text-slate-400 mt-1 break-words whitespace-normal line-clamp-2">{n.message}</p>
                      <p className="text-[10px] text-slate-500 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}