'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import HoldPunchCard from '../../components/HoldPunchCard';

export default function EmployeeDashboard() {
  const [user, setUser] = useState<any>(null);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => { if (!document.hidden) setTick((n) => n + 1); }, 15000);
    const onVisible = () => { if (!document.hidden) setTick((n) => n + 1); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch('/api/auth/profile', { headers }).then(r => r.json()),
      fetch('/api/dashboard/employee-stats', { headers }).then(r => r.json()),
    ]).then(([prof, stats]) => {
      setUser(prof.user);
      if (prof.user.role === 'COMPANY_ADMIN') window.location.href = '/company';
      if (prof.user.role === 'TECHNICIAN') window.location.href = '/technician';
      if (prof.user.role === 'SUPER_ADMIN') window.location.href = '/superadmin';
      if (stats && stats.counts) setData(stats);
      else setError('Failed to load data');
    }).catch(() => { if (tick === 0) setError('Failed to load'); }).finally(() => setLoading(false));
  }, [tick]);

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;
  if (error) return <div className="p-8 text-red-400">{error}</div>;
  if (!data) return <div className="p-8 text-slate-400">No data</div>;

  const { counts, ticketTrend, priorityCounts, recentTickets, assets, pendingLeaves, recentLeaves, recentRequests } = data;
  const maxTrend = ticketTrend?.length > 0 ? Math.max(...ticketTrend.map((d: any) => d.count), 1) : 1;

  const getStatusColor = (s: string) => s === 'OPEN' ? 'bg-blue-500/20 text-blue-400' : s === 'IN_PROGRESS' ? 'bg-yellow-500/20 text-yellow-400' : s === 'RESOLVED' ? 'bg-green-500/20 text-green-400' : 'bg-slate-500/20 text-slate-400';
  const getPriorityColor = (p: string) => p === 'URGENT' ? 'bg-red-500/20 text-red-400' : p === 'HIGH' ? 'bg-orange-500/20 text-orange-400' : p === 'MEDIUM' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-blue-500/20 text-blue-400';

  return (
    <div className="p-4 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">My Dashboard</h2>
        <p className="text-slate-400 mt-1 text-sm md:text-base">Welcome, {user?.email}</p>
      </div>

      {/* Check-In / Check-Out (press and hold 3 seconds) */}
      <HoldPunchCard />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-4 md:p-6">
          <p className="text-blue-100 text-xs md:text-sm">Total Tickets</p>
          <p className="text-2xl md:text-4xl font-bold mt-2">{counts.total}</p>
        </div>
        <div className="bg-gradient-to-br from-yellow-600 to-yellow-700 rounded-xl p-4 md:p-6">
          <p className="text-yellow-100 text-xs md:text-sm">Open</p>
          <p className="text-2xl md:text-4xl font-bold mt-2">{counts.open}</p>
        </div>
        <div className="bg-gradient-to-br from-orange-600 to-orange-700 rounded-xl p-4 md:p-6">
          <p className="text-orange-100 text-xs md:text-sm">In Progress</p>
          <p className="text-2xl md:text-4xl font-bold mt-2">{counts.inProgress}</p>
        </div>
        <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl p-4 md:p-6">
          <p className="text-green-100 text-xs md:text-sm">Resolved</p>
          <p className="text-2xl md:text-4xl font-bold mt-2">{counts.resolved}</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <Link href="/employee/new-ticket" className="bg-blue-600 hover:bg-blue-500 rounded-xl p-4 text-center transition">
          <p className="text-2xl md:text-3xl mb-1">🎫</p>
          <p className="text-xs md:text-sm font-semibold">New Ticket</p>
        </Link>
        <Link href="/employee/services" className="bg-purple-600 hover:bg-purple-500 rounded-xl p-4 text-center transition">
          <p className="text-2xl md:text-3xl mb-1">🛍️</p>
          <p className="text-xs md:text-sm font-semibold">IT Services</p>
        </Link>
        <Link href="/employee/leave" className="bg-orange-600 hover:bg-orange-500 rounded-xl p-4 text-center transition">
          <p className="text-2xl md:text-3xl mb-1">🏖️</p>
          <p className="text-xs md:text-sm font-semibold">Request Leave</p>
        </Link>
        <Link href="/employee/tickets" className="bg-green-600 hover:bg-green-500 rounded-xl p-4 text-center transition">
          <p className="text-2xl md:text-3xl mb-1">💬</p>
          <p className="text-xs md:text-sm font-semibold">My Tickets</p>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 mb-6">
        {/* Ticket Trend */}
        <div className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6">
          <h3 className="text-lg md:text-xl font-semibold mb-4">📊 My Ticket Trend (7 Days)</h3>
          {ticketTrend?.length === 0 ? <p className="text-slate-500 text-sm">No data</p> : (
            <div className="flex items-end justify-between gap-1 md:gap-2 h-40 md:h-48">
              {ticketTrend.map((day: any) => (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex justify-center items-end h-32 md:h-40">
                    <div className="w-6 md:w-8 bg-blue-500 rounded-t transition-all" style={{ height: `${(day.count / maxTrend) * 100}%`, minHeight: day.count > 0 ? '4px' : '0' }} />
                  </div>
                  <span className="text-xs text-slate-400">{day.day}</span>
                  <span className="text-xs font-semibold">{day.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Priority Breakdown */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6">
          <h3 className="text-lg md:text-xl font-semibold mb-4">🎯 By Priority</h3>
          {priorityCounts?.length === 0 ? <p className="text-slate-500 text-sm">No tickets</p> : (
            <div className="space-y-3">
              {priorityCounts.map((p: any) => {
                const pct = counts.total > 0 ? Math.round((p._count / counts.total) * 100) : 0;
                return (
                  <div key={p.priority}>
                    <div className="flex justify-between text-sm mb-1">
                      <span>{p.priority}</span>
                      <span className="font-semibold">{p._count} ({pct}%)</span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-2">
                      <div className={`h-2 rounded-full ${p.priority === 'URGENT' ? 'bg-red-500' : p.priority === 'HIGH' ? 'bg-orange-500' : p.priority === 'MEDIUM' ? 'bg-yellow-500' : 'bg-blue-500'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mb-6">
        {/* Recent Tickets */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg md:text-xl font-semibold">🎫 My Recent Tickets</h3>
            <Link href="/employee/tickets" className="text-sm text-blue-400 hover:text-blue-300">View all →</Link>
          </div>
          {recentTickets?.length === 0 ? <p className="text-slate-500 text-sm">No tickets</p> : (
            <div className="space-y-2">
              {recentTickets.map((t: any) => (
                <Link key={t.id} href="/employee/tickets" className="block bg-slate-900 p-3 rounded-lg hover:bg-slate-700 transition">
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-sm font-medium">{t.subject}</p>
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${getStatusColor(t.status)}`}>{t.status}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span className="font-mono">{t.ticketNumber}</span>
                    <span className={`px-1.5 py-0.5 rounded ${getPriorityColor(t.priority)}`}>{t.priority}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* My Assets */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg md:text-xl font-semibold">💻 My Assets</h3>
            <Link href="/employee/my-assets" className="text-sm text-blue-400 hover:text-blue-300">View all →</Link>
          </div>
          {assets?.length === 0 ? <p className="text-slate-500 text-sm">No assets assigned</p> : (
            <div className="space-y-2">
              {assets.map((a: any) => (
                <div key={a.id} className="bg-slate-900 p-3 rounded-lg">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm font-medium">{a.name}</p>
                      <p className="text-xs text-slate-500">{a.type} • {a.serialNumber || 'No SN'}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded text-xs font-semibold bg-green-500/20 text-green-400">{a.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Leaves & Requests */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {/* Recent Leaves */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg md:text-xl font-semibold">🏖️ My Leaves</h3>
            <Link href="/employee/leave" className="text-sm text-blue-400 hover:text-blue-300">View all →</Link>
          </div>
          {recentLeaves?.length === 0 ? <p className="text-slate-500 text-sm">No leaves requested</p> : (
            <div className="space-y-2">
              {recentLeaves.map((l: any) => (
                <div key={l.id} className="bg-slate-900 p-3 rounded-lg">
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-sm font-medium">{l.leaveType}</p>
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${l.status === 'APPROVED' ? 'bg-green-500/20 text-green-400' : l.status === 'REJECTED' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}`}>{l.status}</span>
                  </div>
                  <p className="text-xs text-slate-500">{new Date(l.startDate).toLocaleDateString()} → {new Date(l.endDate).toLocaleDateString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Service Requests */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg md:text-xl font-semibold">🛍️ My Service Requests</h3>
            <Link href="/employee/my-requests" className="text-sm text-blue-400 hover:text-blue-300">View all →</Link>
          </div>
          {recentRequests?.length === 0 ? <p className="text-slate-500 text-sm">No service requests</p> : (
            <div className="space-y-2">
              {recentRequests.map((r: any) => (
                <div key={r.id} className="bg-slate-900 p-3 rounded-lg">
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-sm font-medium">{r.catalog?.icon} {r.catalog?.name}</p>
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${r.status === 'APPROVED' ? 'bg-green-500/20 text-green-400' : r.status === 'REJECTED' ? 'bg-red-500/20 text-red-400' : r.status === 'COMPLETED' ? 'bg-blue-500/20 text-blue-400' : 'bg-yellow-500/20 text-yellow-400'}`}>{r.status}</span>
                  </div>
                  <p className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleDateString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
