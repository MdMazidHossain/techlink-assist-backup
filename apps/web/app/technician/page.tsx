'use client';
import { useEffect, useState } from 'react';

export default function TechnicianDashboard() {
  const [user, setUser] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => { if (!document.hidden) setTick((n) => n + 1); }, 15000);
    const onVisible = () => { if (!document.hidden) setTick((n) => n + 1); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch('/api/auth/profile', { headers }).then(r => r.json()),
      fetch('/api/tickets/detailed-stats', { headers }).then(r => r.json()),
    ]).then(([prof, statsData]) => {
      setUser(prof.user);
      if (prof.user.role === 'COMPANY_ADMIN') window.location.href = '/company';
      if (prof.user.role === 'EMPLOYEE') window.location.href = '/employee';
      if (prof.user.role === 'SUPER_ADMIN') window.location.href = '/superadmin';
      setStats(statsData);
    }).catch(() => { if (tick === 0) { localStorage.removeItem('token'); window.location.href = '/login'; } })
      .finally(() => setLoading(false));
  }, [tick]);

  const formatMinutes = (mins: number) => {
    if (!mins || mins === 0) return '0 min';
    if (mins < 60) return `${mins} min`;
    const hours = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return `${hours}h ${remainingMins}m`;
  };

  const getPriorityColor = (p: string) => {
    if (p === 'URGENT') return 'bg-red-500/20 text-red-400';
    if (p === 'HIGH') return 'bg-orange-500/20 text-orange-400';
    if (p === 'MEDIUM') return 'bg-yellow-500/20 text-yellow-400';
    return 'bg-blue-500/20 text-blue-400';
  };

  if (loading) return <div className="p-8 text-slate-400">Loading dashboard...</div>;
  if (!stats) return <div className="p-8 text-slate-400">No data</div>;

  const maxTrendValue = Math.max(...stats.weeklyTrend.map((d: any) => Math.max(d.created, d.resolved)), 1);

  return (
    <div className="p-4 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl md:text-3xl font-bold">Technician Dashboard</h2>
        <p className="text-slate-400 mt-1">Welcome back, {user?.email}</p>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-6 shadow-lg">
          <p className="text-blue-100 text-sm">Total Assigned</p>
          <p className="text-4xl font-bold mt-2">{stats.total}</p>
        </div>
        <div className="bg-gradient-to-br from-yellow-600 to-yellow-700 rounded-xl p-6 shadow-lg">
          <p className="text-yellow-100 text-sm">Open</p>
          <p className="text-4xl font-bold mt-2">{stats.open}</p>
        </div>
        <div className="bg-gradient-to-br from-orange-600 to-orange-700 rounded-xl p-6 shadow-lg">
          <p className="text-orange-100 text-sm">In Progress</p>
          <p className="text-4xl font-bold mt-2">{stats.inProgress}</p>
        </div>
        <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl p-6 shadow-lg">
          <p className="text-green-100 text-sm">Resolved</p>
          <p className="text-4xl font-bold mt-2">{stats.resolved}</p>
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-400 text-sm">Average Resolution Time</p>
              <p className="text-3xl font-bold mt-2 text-blue-400">{formatMinutes(stats.avgResolutionMinutes)}</p>
            </div>
            <span className="text-3xl">⏱️</span>
          </div>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-400 text-sm">SLA Compliance</p>
              <p className={`text-3xl font-bold mt-2 ${stats.slaCompliance >= 90 ? 'text-green-400' : stats.slaCompliance >= 70 ? 'text-yellow-400' : 'text-red-400'}`}>
                {stats.slaCompliance}%
              </p>
            </div>
            <span className="text-3xl">🎯</span>
          </div>
          <div className="mt-3 w-full bg-slate-900 rounded-full h-2">
            <div className={`h-2 rounded-full ${stats.slaCompliance >= 90 ? 'bg-green-500' : stats.slaCompliance >= 70 ? 'bg-yellow-500' : 'bg-red-500'}`}
                 style={{ width: `${stats.slaCompliance}%` }} />
          </div>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-slate-400 text-sm">Closed Tickets</p>
              <p className="text-3xl font-bold mt-2 text-purple-400">{stats.closed}</p>
            </div>
            <span className="text-3xl">✅</span>
          </div>
        </div>
      </div>

      {/* Weekly Trend Chart */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-semibold">📊 Weekly Performance</h3>
          <div className="flex gap-4 text-sm">
            <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-blue-500"></span> Created</span>
            <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-green-500"></span> Resolved</span>
          </div>
        </div>
        <div className="flex items-end justify-between gap-2 h-48">
          {stats.weeklyTrend.map((day: any) => (
            <div key={day.date} className="flex-1 flex flex-col items-center gap-2">
              <div className="flex gap-1 h-40 items-end w-full justify-center">
                <div
                  className="w-6 bg-blue-500 rounded-t transition-all hover:bg-blue-400"
                  style={{ height: `${(day.created / maxTrendValue) * 100}%`, minHeight: day.created > 0 ? '4px' : '0' }}
                  title={`${day.created} created`}
                />
                <div
                  className="w-6 bg-green-500 rounded-t transition-all hover:bg-green-400"
                  style={{ height: `${(day.resolved / maxTrendValue) * 100}%`, minHeight: day.resolved > 0 ? '4px' : '0' }}
                  title={`${day.resolved} resolved`}
                />
              </div>
              <span className="text-xs text-slate-400">{day.day}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Priority Tickets */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <h3 className="text-xl font-semibold mb-4">🚨 Priority Tickets</h3>
          {stats.priorityTickets?.length === 0 ? (
            <p className="text-slate-500 text-sm">No urgent tickets</p>
          ) : (
            <div className="space-y-2">
              {stats.priorityTickets?.map((t: any) => (
                <a key={t.id} href="/technician/tickets" className="block bg-slate-900 p-3 rounded-lg hover:bg-slate-700 transition">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${getPriorityColor(t.priority)}`}>{t.priority}</span>
                        <span className="text-xs text-slate-500 font-mono">{t.ticketNumber}</span>
                      </div>
                      <p className="text-sm font-medium">{t.subject}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {t.sla?.remainingMinutes > 0
                          ? `⏰ ${formatMinutes(t.sla.remainingMinutes)} left`
                          : t.sla?.remainingMinutes < 0
                          ? `🚨 ${formatMinutes(Math.abs(t.sla.remainingMinutes))} overdue`
                          : '⏰ Due now'}
                      </p>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Priority Breakdown */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <h3 className="text-xl font-semibold mb-4">📊 Tickets by Priority</h3>
          <div className="space-y-3">
            {stats.priorityCounts?.map((p: any) => {
              const pct = stats.total > 0 ? Math.round((p._count / stats.total) * 100) : 0;
              return (
                <div key={p.priority}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{p.priority}</span>
                    <span className="font-semibold">{p._count} ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-900 rounded-full h-2">
                    <div className={`h-2 rounded-full ${p.priority === 'URGENT' ? 'bg-red-500' : p.priority === 'HIGH' ? 'bg-orange-500' : p.priority === 'MEDIUM' ? 'bg-yellow-500' : 'bg-blue-500'}`}
                         style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Chats */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 mt-6">
        <h3 className="text-xl font-semibold mb-4">💬 Recent Chat Activity</h3>
        {stats.recentComments?.length === 0 ? (
          <p className="text-slate-500 text-sm">No recent activity</p>
        ) : (
          <div className="space-y-2">
            {stats.recentComments?.map((c: any) => (
              <div key={c.id} className="bg-slate-900 p-3 rounded-lg">
                <div className="flex justify-between items-start mb-1">
                  <p className="text-sm font-medium">
                    <span className="text-blue-400">{c.user?.firstName} {c.user?.lastName}</span>
                    <span className="text-slate-500"> on </span>
                    <span className="font-mono text-xs">{c.ticket?.ticketNumber}</span>
                  </p>
                  <span className="text-xs text-slate-500">{new Date(c.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-sm text-slate-400 mt-1">"{c.message.substring(0, 100)}{c.message.length > 100 ? '...' : ''}"</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
