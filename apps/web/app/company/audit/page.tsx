'use client';
import { useEffect, useState } from 'react';

const INPUT = 'px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm';

export default function AuditLogPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [stats, setStats] = useState({ total: 0, today: 0, thisWeek: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const loadLogs = async () => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (action) qs.set('action', action);
    if (dateFrom) qs.set('from', new Date(dateFrom + 'T00:00:00').toISOString());
    if (dateTo) qs.set('to', new Date(dateTo + 'T23:59:59.999').toISOString());
    qs.set('limit', '300');
    try {
      const res = await fetch('/api/audit/logs?' + qs.toString(), { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      setLogs(Array.isArray(json) ? json : []);
    } catch (e) {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };
    fetch('/api/audit/stats', { headers }).then((r) => r.json()).then((s) => { if (s && typeof s.total === 'number') setStats(s); }).catch(() => {});
    fetch('/api/audit/actions', { headers }).then((r) => r.json()).then((a) => setActions(Array.isArray(a) ? a : [])).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { loadLogs(); }, 300);
    return () => clearTimeout(t);
  }, [search, action, dateFrom, dateTo]);

  const getActionStyle = (a: string) => {
    if (a.includes('CREATED') || a === 'LOGIN') return 'bg-green-500/20 text-green-400';
    if (a.includes('DELETED') || a.includes('REJECTED') || a.includes('SUSPENDED')) return 'bg-red-500/20 text-red-400';
    if (a.includes('UPDATED') || a.includes('ASSIGNED') || a.includes('APPROVED')) return 'bg-blue-500/20 text-blue-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  const getActionIcon = (a: string) => {
    if (a.includes('LOGIN')) return '🔐';
    if (a.includes('LOGOUT')) return '🚪';
    if (a.includes('USER')) return '👤';
    if (a.includes('TICKET')) return '🎫';
    if (a.includes('ASSET')) return '💻';
    if (a.includes('LEAVE')) return '🏖️';
    if (a.includes('SERVICE')) return '🛍️';
    if (a.includes('INVENTORY')) return '📦';
    if (a.includes('PASSWORD')) return '🔑';
    if (a.includes('TENANT')) return '🏢';
    return '📝';
  };

  const filtering = !!(search.trim() || action || dateFrom || dateTo);

  return (
    <div className="p-4 md:p-8">
      <h2 className="text-2xl md:text-3xl font-bold mb-6">Audit Logs</h2>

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

      <div className="flex flex-wrap gap-3 items-center mb-4">
        <div className="relative">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search user email, name or action..." className={INPUT + ' pr-9 w-72'} />
          {search && (
            <button onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-lg leading-none">&times;</button>
          )}
        </div>
        <select value={action} onChange={(e) => setAction(e.target.value)} className={INPUT}>
          <option value="">All Actions</option>
          {actions.map((a) => <option key={a} value={a}>{getActionIcon(a)} {a.replace(/_/g, ' ')}</option>)}
        </select>
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <span>From</span>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={INPUT} />
          <span>To</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={INPUT} />
        </div>
        {filtering && (
          <button onClick={() => { setSearch(''); setAction(''); setDateFrom(''); setDateTo(''); }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold">Clear</button>
        )}
        <span className="text-sm text-slate-400">{logs.length} log(s)</span>
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : logs.length === 0 ? (
        <p className="text-slate-400">{filtering ? 'No results found.' : 'No logs found.'}</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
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
              {logs.map((log: any) => (
                <tr key={log.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-xs text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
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
