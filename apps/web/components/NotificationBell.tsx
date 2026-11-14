'use client';
import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function NotificationBell() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [mounted, setMounted] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Ensure we are on the client side before using Portal
  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchNotifications = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const [listRes, countRes] = await Promise.all([
        fetch('/api/notifications', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/notifications/unread-count', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      setNotifications(await listRes.json());
      const count = await countRes.json();
      setUnreadCount(typeof count === 'number' ? count : count.count || 0);
    } catch {}
  };

  useEffect(() => {
    if (!mounted) return;
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [mounted]);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (id: string) => {
    const token = localStorage.getItem('token');
    await fetch(`/api/notifications/${id}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    fetchNotifications();
  };

  const markAllAsRead = async () => {
    const token = localStorage.getItem('token');
    await fetch('/api/notifications/mark-all-read', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    fetchNotifications();
  };

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        className="relative p-2 hover:bg-slate-700 rounded-lg transition-colors focus:outline-none"
        aria-label="Notifications"
      >
        <span className="text-xl">🔔</span>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-xs rounded-full min-w-[18px] h-[18px] flex items-center justify-center font-bold px-1">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {mounted && showDropdown && createPortal(
        <div
          className="bg-slate-800 border border-slate-700 rounded-lg shadow-2xl overflow-hidden flex flex-col"
          style={{
            position: 'fixed',
            top: '70px', // হেডারের নিচে (প্রয়োজনে বাড়ানো বা কমানো যাবে)
            right: '30px', // ডান দিক থেকে দূরত্ব
            width: '340px',
            maxWidth: 'calc(100vw - 40px)',
            maxHeight: '80vh',
            zIndex: 999999, // সবার উপরে রাখার জন্য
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
                  onClick={() => markAsRead(n.id)}
                  className={`p-3 border-b border-slate-700 cursor-pointer hover:bg-slate-700 transition ${!n.isRead ? 'bg-slate-750' : ''}`}
                >
                  <div className="flex items-start gap-2">
                    <span className={`mt-1 flex-shrink-0 text-xs ${!n.isRead ? 'text-blue-400' : 'text-slate-600'}`}>●</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold break-words whitespace-normal leading-tight">{n.title}</p>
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
