'use client';
import { useEffect, useState } from 'react';

export default function CompanyDashboard() {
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
      fetch('/api/dashboard/company-stats', { headers }).then(r => r.json()),
    ]).then(([prof, stats]) => {
      console.log('Dashboard data loaded:', stats);
      setUser(prof.user);
      
      // Safe data check
      if (stats && stats.counts) {
        setData(stats);
      } else {
        setError('Dashboard data invalid. Please refresh.');
        setData({
          counts: { employees: 0, tickets: 0, assets: 0, devices: 0, onlineDevices: 0, leaves: 0, openTickets: 0, inProgressTickets: 0, resolvedTickets: 0, closedTickets: 0 },
          ticketTrend: [],
          assetTypes: [],
          ticketPriorities: [],
          ticketTargets: [],
          slaBreaches: [],
          slaBreachCount: 0,
          recentTickets: [],
          recentLeaves: [],
          lowStockCount: 0,
        });
      }
    }).catch((err) => {
      console.error('Dashboard fetch failed:', err);
      setError('Failed to load. Please refresh.');
    }).finally(() => setLoading(false));
  }, [tick]);

  if (loading) return <div className="p-8 text-slate-400">Loading dashboard...</div>;

  const { counts, ticketTrend, assetTypes, ticketPriorities, ticketTargets, slaBreaches, slaBreachCount, recentTickets, recentLeaves, lowStockCount } = data || {};

  const safeCounts = counts || { employees: 0, tickets: 0, assets: 0, devices: 0, onlineDevices: 0, leaves: 0, openTickets: 0, inProgressTickets: 0, resolvedTickets: 0, closedTickets: 0 };
  const safeTrend = Array.isArray(ticketTrend) ? ticketTrend : [];
  const safeAssets = Array.isArray(assetTypes) ? assetTypes : [];
  const safeTargets = Array.isArray(ticketTargets) ? ticketTargets : [];
  const safeRecentTickets = Array.isArray(recentTickets) ? recentTickets : [];
  const safeRecentLeaves = Array.isArray(recentLeaves) ? recentLeaves : [];

  const maxTrend = safeTrend.length > 0 ? Math.max(...safeTrend.map((d: any) => Math.max(d.created, d.resolved)), 1) : 1;

  const getPriorityColor = (p: string) => p === 'URGENT' ? 'bg-red-500/20 text-red-400' : p === 'HIGH' ? 'bg-orange-500/20 text-orange-400' : p === 'MEDIUM' ? 'bg-yellow-500/20 text-yellow-400' : 'bg-blue-500/20 text-blue-400';
  const getStatusColor = (s: string) => s === 'OPEN' ? 'bg-blue-500/20 text-blue-400' : s === 'IN_PROGRESS' ? 'bg-yellow-500/20 text-yellow-400' : s === 'RESOLVED' ? 'bg-green-500/20 text-green-400' : 'bg-slate-500/20 text-slate-400';

  const totalTickets = safeCounts.tickets || 1;
  const totalAssets = safeCounts.assets || 1;

  return (
    <div className="p-4 md:p-8">
      {error && (
        <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4">
          ⚠️ {error}
        </div>
      )}

      <div className="mb-8">
        <h2 className="text-2xl md:text-3xl font-bold">Dashboard</h2>
        <p className="text-slate-400 mt-1">Welcome back, {user?.email}</p>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-6 shadow-lg">
          <p className="text-blue-100 text-sm">Total Employees</p>
          <p className="text-3xl md:text-4xl font-bold mt-2">{safeCounts.employees}</p>
        </div>
        <div className="bg-gradient-to-br from-purple-600 to-purple-700 rounded-xl p-6 shadow-lg">
          <p className="text-purple-100 text-sm">Total Tickets</p>
          <p className="text-3xl md:text-4xl font-bold mt-2">{safeCounts.tickets}</p>
        </div>
        <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl p-6 shadow-lg">
          <p className="text-green-100 text-sm">Total Assets</p>
          <p className="text-3xl md:text-4xl font-bold mt-2">{safeCounts.assets}</p>
        </div>
        <div className="bg-gradient-to-br from-orange-600 to-orange-700 rounded-xl p-6 shadow-lg">
          <p className="text-orange-100 text-sm">Active Devices</p>
          <p className="text-3xl md:text-4xl font-bold mt-2">{safeCounts.onlineDevices}/{safeCounts.devices}</p>
        </div>
      </div>

      {/* Alerts */}
      {(slaBreachCount > 0 || lowStockCount > 0 || safeCounts.leaves > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {slaBreachCount > 0 && (
            <a href="/company/tickets" className="bg-red-500/10 border border-red-500/50 rounded-xl p-4 hover:bg-red-500/20 transition">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🚨</span>
                <div>
                  <p className="text-red-400 font-semibold">{slaBreachCount} SLA Breaches</p>
                  <p className="text-xs text-slate-400">Click to view</p>
                </div>
              </div>
            </a>
          )}
          {lowStockCount > 0 && (
            <a href="/company/inventory" className="bg-yellow-500/10 border border-yellow-500/50 rounded-xl p-4 hover:bg-yellow-500/20 transition">
              <div className="flex items-center gap-3">
                <span className="text-3xl">⚠️</span>
                <div>
                  <p className="text-yellow-400 font-semibold">{lowStockCount} Low Stock</p>
                  <p className="text-xs text-slate-400">Restock needed</p>
                </div>
              </div>
            </a>
          )}
          {safeCounts.leaves > 0 && (
            <a href="/company/leave" className="bg-blue-500/10 border border-blue-500/50 rounded-xl p-4 hover:bg-blue-500/20 transition">
              <div className="flex items-center gap-3">
                <span className="text-3xl">🏖️</span>
                <div>
                  <p className="text-blue-400 font-semibold">{safeCounts.leaves} Leave Requests</p>
                  <p className="text-xs text-slate-400">Pending approval</p>
                </div>
              </div>
            </a>
          )}
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-xl p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-semibold">📊 Ticket Trend (7 Days)</h3>
            <div className="flex gap-3 text-xs">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-blue-500"></span> Created</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-green-500"></span> Resolved</span>
            </div>
          </div>
          {safeTrend.length === 0 ? <p className="text-slate-500 text-sm">No data</p> : (
            <div className="flex items-end justify-between gap-2 h-48">
              {safeTrend.map((day: any) => (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-1">
                  <div className="flex gap-1 h-40 items-end w-full justify-center">
                    <div className="w-4 bg-blue-500 rounded-t transition-all" style={{ height: `${(day.created / maxTrend) * 100}%`, minHeight: day.created > 0 ? '4px' : '0' }} />
                    <div className="w-4 bg-green-500 rounded-t transition-all" style={{ height: `${(day.resolved / maxTrend) * 100}%`, minHeight: day.resolved > 0 ? '4px' : '0' }} />
                  </div>
                  <span className="text-xs text-slate-400">{day.day}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <h3 className="text-xl font-semibold mb-4">🎫 Tickets by Status</h3>
          <div className="space-y-3">
            {[
              { label: 'Open', value: safeCounts.openTickets, color: 'bg-blue-500' },
              { label: 'In Progress', value: safeCounts.inProgressTickets, color: 'bg-yellow-500' },
              { label: 'Resolved', value: safeCounts.resolvedTickets, color: 'bg-green-500' },
              { label: 'Closed', value: safeCounts.closedTickets, color: 'bg-slate-500' },
            ].map((item) => {
              const pct = totalTickets > 0 ? Math.round((item.value / totalTickets) * 100) : 0;
              return (
                <div key={item.label}>
                  <div className="flex justify-between text-sm mb-1"><span>{item.label}</span><span className="font-semibold">{item.value} ({pct}%)</span></div>
                  <div className="w-full bg-slate-900 rounded-full h-2"><div className={`h-2 rounded-full ${item.color}`} style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Assets & Targets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <h3 className="text-xl font-semibold mb-4">💻 Assets by Type</h3>
          <div className="space-y-3">
            {safeAssets.length === 0 ? <p className="text-slate-500 text-sm">No assets</p> : safeAssets.map((a: any) => {
              const pct = totalAssets > 0 ? Math.round((a._count / totalAssets) * 100) : 0;
              return (
                <div key={a.type}>
                  <div className="flex justify-between text-sm mb-1"><span>{a.type}</span><span className="font-semibold">{a._count} ({pct}%)</span></div>
                  <div className="w-full bg-slate-900 rounded-full h-2"><div className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-500" style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <h3 className="text-xl font-semibold mb-4">🎯 Tickets by Target</h3>
          <div className="space-y-3">
            {safeTargets.length === 0 ? <p className="text-slate-500 text-sm">No tickets</p> : safeTargets.map((t: any) => {
              const pct = totalTickets > 0 ? Math.round((t._count / totalTickets) * 100) : 0;
              const icon = t.target === 'IT' ? '🖥️' : t.target === 'HR' ? '👥' : t.target === 'ADMIN' ? '⚙️' : '📋';
              return (
                <div key={t.target || 'none'}>
                  <div className="flex justify-between text-sm mb-1"><span>{icon} {t.target || 'Unknown'}</span><span className="font-semibold">{t._count} ({pct}%)</span></div>
                  <div className="w-full bg-slate-900 rounded-full h-2"><div className="h-2 rounded-full bg-gradient-to-r from-green-500 to-blue-500" style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-semibold">🎫 Recent Tickets</h3>
            <a href="/company/tickets" className="text-sm text-blue-400 hover:text-blue-300">View all →</a>
          </div>
          {safeRecentTickets.length === 0 ? <p className="text-slate-500 text-sm">No tickets</p> : (
            <div className="space-y-2">
              {safeRecentTickets.map((t: any) => (
                <div key={t.id} className="bg-slate-900 p-3 rounded-lg">
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-sm font-medium">{t.subject}</p>
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${getStatusColor(t.status)}`}>{t.status}</span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>{t.createdBy?.firstName} {t.createdBy?.lastName}</span>
                    <span className={`px-1.5 py-0.5 rounded ${getPriorityColor(t.priority)}`}>{t.priority}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-semibold">🏖️ Recent Leaves</h3>
            <a href="/company/leave" className="text-sm text-blue-400 hover:text-blue-300">View all →</a>
          </div>
          {safeRecentLeaves.length === 0 ? <p className="text-slate-500 text-sm">No leaves</p> : (
            <div className="space-y-2">
              {safeRecentLeaves.map((l: any) => (
                <div key={l.id} className="bg-slate-900 p-3 rounded-lg">
                  <div className="flex justify-between items-start mb-1">
                    <p className="text-sm font-medium">{l.userEmail}</p>
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${l.status === 'APPROVED' ? 'bg-green-500/20 text-green-400' : l.status === 'REJECTED' ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}`}>{l.status}</span>
                  </div>
                  <p className="text-xs text-slate-500">{l.leaveType} • {new Date(l.startDate).toLocaleDateString()} → {new Date(l.endDate).toLocaleDateString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

