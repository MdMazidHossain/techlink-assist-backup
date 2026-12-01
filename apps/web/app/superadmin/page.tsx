'use client';
import { useEffect, useState } from 'react';
import SubscriptionAlerts from '../../components/SubscriptionAlerts';

export default function SuperAdminDashboard() {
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
    fetch('/api/superadmin/stats', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(setStats)
      .catch(() => setStats((prev: any) => prev || { totalTenants: 0, activeTenants: 0, suspendedTenants: 0, totalUsers: 0, totalTickets: 0 }))
      .finally(() => setLoading(false));
  }, [tick]);

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;

  return (
    <div className="p-4 md:p-8">
      <div className="mb-8">
        <h2 className="text-2xl md:text-3xl font-bold">Platform Dashboard</h2>
        <p className="text-slate-400 mt-1 text-sm">Welcome to TechLink Assist Platform</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-4 md:p-6">
          <p className="text-blue-100 text-xs md:text-sm">Total Companies</p>
          <p className="text-2xl md:text-4xl font-bold mt-2">{stats?.totalTenants || 0}</p>
        </div>
        <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl p-4 md:p-6">
          <p className="text-green-100 text-xs md:text-sm">Active</p>
          <p className="text-2xl md:text-4xl font-bold mt-2">{stats?.activeTenants || 0}</p>
        </div>
        <div className="bg-gradient-to-br from-red-600 to-red-700 rounded-xl p-4 md:p-6">
          <p className="text-red-100 text-xs md:text-sm">Suspended</p>
          <p className="text-2xl md:text-4xl font-bold mt-2">{stats?.suspendedTenants || 0}</p>
        </div>
        <div className="bg-gradient-to-br from-purple-600 to-purple-700 rounded-xl p-4 md:p-6">
          <p className="text-purple-100 text-xs md:text-sm">Total Users</p>
          <p className="text-2xl md:text-4xl font-bold mt-2">{stats?.totalUsers || 0}</p>
        </div>
      </div>

      <SubscriptionAlerts />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <h3 className="text-xl font-semibold mb-4">🎯 Platform Overview</h3>
          <div className="space-y-3">
            <div className="flex justify-between py-2 border-b border-slate-700">
              <span className="text-slate-400">Total Companies</span>
              <span className="font-semibold">{stats?.totalTenants || 0}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-700">
              <span className="text-slate-400">Active Companies</span>
              <span className="font-semibold text-green-400">{stats?.activeTenants || 0}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-700">
              <span className="text-slate-400">Suspended Companies</span>
              <span className="font-semibold text-red-400">{stats?.suspendedTenants || 0}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-400">Total Users (All Companies)</span>
              <span className="font-semibold">{stats?.totalUsers || 0}</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <h3 className="text-xl font-semibold mb-4">⚡ Quick Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            <a href="/superadmin/tenants" className="bg-blue-600 hover:bg-blue-500 rounded-lg p-4 text-center transition">
              <p className="text-2xl mb-1">🏢</p>
              <p className="text-sm font-semibold">Companies</p>
            </a>
            <a href="/superadmin/plans" className="bg-purple-600 hover:bg-purple-500 rounded-lg p-4 text-center transition">
              <p className="text-2xl mb-1">💳</p>
              <p className="text-sm font-semibold">Plans</p>
            </a>
            <a href="/superadmin/revenue" className="bg-green-600 hover:bg-green-500 rounded-lg p-4 text-center transition">
              <p className="text-2xl mb-1">💰</p>
              <p className="text-sm font-semibold">Revenue</p>
            </a>
            <a href="/superadmin/users" className="bg-orange-600 hover:bg-orange-500 rounded-lg p-4 text-center transition">
              <p className="text-2xl mb-1">👥</p>
              <p className="text-sm font-semibold">Users</p>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

