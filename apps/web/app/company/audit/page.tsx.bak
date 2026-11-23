'use client';
import { useEffect, useState } from 'react';

export default function AuditLogPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, today: 0, thisWeek: 0 });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch('/api/audit/logs', { headers }).then(r => r.json()),
      fetch('/api/audit/stats', { headers }).then(r => r.json()),
    ]).then(([l, s]) => {
      setLogs(Array.isArray(l) ? l : []);
      setStats(s);
    }).catch(() => setLogs([])).finally(() => setLoading(false));
  }, []);

  const getActionStyle = (action: string) => {
    if (action.includes('CREATED') || action === 'LOGIN') return 'bg-green-500/20 text-green-400';
    if (action.includes('DELETED') || action.includes('REJECTED') || action.includes('SUSPENDED')) return 'bg-red-500/20 text-red-400';
    if (action.includes('UPDATED') || action.includes('ASSIGNED') || action.includes('APPROVED')) return 'bg-blue-500/20 text-blue-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  const getActionIcon = (action: string) => {
    if (action.includes('LOGIN')) return '🔐';
    if (action.includes('LOGOUT')) return '🚪';
    if (action.includes('USER')) return '👤';
    if (action.includes('TICKET')) return '🎫';
    if (action.includes('ASSET')) return '💻';
    if (action.includes('LEAVE')) return '🏖️';
    if (action.includes('SERVICE')) return '🛍️';
    if (action.includes('INVENTORY')) return '📦';
    if (action.includes('PASSWORD')) return '🔑';
    if (action.includes('TENANT')) return '🏢';
    return '📝';
  };

  const filteredLogs = filter ? logs.filter((l: any) => l.action.includes(filter.toUpperCase())) : logs;

  const uniqueActions = Array.from(new Set(logs.map((l: any) => l.action)));

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold mb-6">Audit Logs</h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-4">
          <p className="text-blue-100 text-sm">Total Logs</p>
          <p className="text-3xl font-bold mt-1">{stats.total}</p>
        </div>
        <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl p-4">
          <p className="text-green-100 text-sm">Today</p>
          <p className="text-3xl font-bold mt-1">{stats.today}</p>
        </div>
        <div className="bg-gradient-to-br from-purple-600 to-purple-700 rounded-xl p-4">
          <p className="text-purple-100 text-sm">This Week</p>
          <p className="text-3xl font-bold mt-1">{stats.thisWeek}</p>
        </div>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        <button onClick={() => setFilter('')} className={`px-3 py-1 rounded-lg text-sm font-semibold ${filter === '' ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}>All</button>
        {uniqueActions.map((action: any) => (
          <button key={action} onClick={() => setFilter(action)} className={`px-3 py-1 rounded-lg text-sm font-semibold ${filter === action ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}>
            {getActionIcon(action)} {action.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : filteredLogs.length === 0 ? (
        <p className="text-slate-400">No logs found.</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((log: any) => (
                <tr key={log.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    {log.user ? `${log.user.firstName} ${log.user.lastName}` : 'System'}
                    <p className="text-xs text-slate-500">{log.user?.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${getActionStyle(log.action)}`}>
                      {getActionIcon(log.action)} {log.action.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-400">{log.entity || '-'}</td>
                  <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                    {log.changes ? JSON.stringify(log.changes).substring(0, 60) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
