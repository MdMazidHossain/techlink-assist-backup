'use client';
import { useCallback, useEffect, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL ?? '/api';

interface AttRecord {
  id: string;
  workDate: string;
  clockIn: string;
  clockOut: string | null;
  isLate: boolean;
  lateMinutes: number;
  workedMinutes: number;
}

interface TodayInfo {
  today: string;
  record: AttRecord | null;
  onLeave: boolean;
  leaveType: string | null;
  isWeekend: boolean;
  config: { workStart: string; graceMinutes: number };
}

interface History {
  month: string;
  records: AttRecord[];
  summary: { presentDays: number; lateDays: number; workedMinutes: number };
}

function fmtTime(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function fmtDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}h ${m}m`;
}

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function errorText(body: any, fallback: string) {
  if (!body) return fallback;
  if (Array.isArray(body.message)) return body.message.join(', ');
  return body.message || fallback;
}

export default function AttendanceClock() {
  const [today, setToday] = useState<TodayInfo | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [month, setMonth] = useState(currentMonth());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);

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

  const loadToday = useCallback(async () => {
    const res = await authFetch('/attendance/my/today');
    if (res.status === 403) {
      setForbidden(true);
      return;
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(errorText(data, 'Could not load attendance'));
    setToday(data);
  }, [authFetch]);

  const loadHistory = useCallback(
    async (m: string) => {
      const res = await authFetch(`/attendance/my?month=${m}`);
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(errorText(data, 'Could not load history'));
      setHistory(data);
    },
    [authFetch],
  );

  useEffect(() => {
    (async () => {
      try {
        await Promise.all([loadToday(), loadHistory(month)]);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load attendance');
      } finally {
        setLoading(false);
      }
    })();
  }, [loadToday, loadHistory, month]);

  const act = async (kind: 'clock-in' | 'clock-out') => {
    setBusy(true);
    setError('');
    try {
      const res = await authFetch(`/attendance/${kind}`, { method: 'POST', body: '{}' });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(errorText(data, 'Action failed'));
      await Promise.all([loadToday(), loadHistory(month)]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="text-slate-400">Loading...</p>;

  if (forbidden) {
    return (
      <div className="bg-red-500/10 border border-red-500/50 rounded-xl p-4">
        <p className="text-red-400 text-sm">⚠️ You don&apos;t have access to Attendance. Please ask your Company Admin.</p>
      </div>
    );
  }

  const rec = today?.record ?? null;
  const clockedIn = !!rec && !rec.clockOut;
  const done = !!rec && !!rec.clockOut;

  return (
    <div className="space-y-6">
      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg text-sm">{error}</div>}

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5">
        <div className="flex flex-wrap justify-between items-start gap-4">
          <div>
            <p className="text-xs text-slate-400">{today?.today}</p>
            {!rec && <h3 className="text-xl font-bold text-white mt-1">You have not clocked in yet</h3>}
            {clockedIn && rec && (
              <>
                <h3 className="text-xl font-bold text-green-400 mt-1">Clocked in at {fmtTime(rec.clockIn)}</h3>
                {rec.isLate && <p className="text-sm text-yellow-400 mt-1">⏰ Late by {rec.lateMinutes} min</p>}
              </>
            )}
            {done && rec && (
              <>
                <h3 className="text-xl font-bold text-white mt-1">Done for today ✅</h3>
                <p className="text-sm text-slate-300 mt-1">
                  {fmtTime(rec.clockIn)} → {fmtTime(rec.clockOut)} · {fmtDuration(rec.workedMinutes)}
                  {rec.isLate ? ` · Late ${rec.lateMinutes} min` : ''}
                </p>
              </>
            )}
            {today?.onLeave && (
              <p className="text-sm text-blue-400 mt-2">🏖️ You have approved leave today ({today.leaveType})</p>
            )}
            {today?.isWeekend && <p className="text-sm text-slate-400 mt-2">Today is a weekly holiday.</p>}
            <p className="text-xs text-slate-500 mt-3">
              Office starts at {today?.config.workStart} (grace {today?.config.graceMinutes} min)
            </p>
          </div>

          <div className="flex gap-2">
            {!rec && (
              <button
                onClick={() => act('clock-in')}
                disabled={busy}
                className="px-6 py-3 bg-green-600 hover:bg-green-500 rounded-lg font-semibold text-white disabled:opacity-50"
              >
                {busy ? '...' : '▶ Clock In'}
              </button>
            )}
            {clockedIn && (
              <button
                onClick={() => act('clock-out')}
                disabled={busy}
                className="px-6 py-3 bg-red-600 hover:bg-red-500 rounded-lg font-semibold text-white disabled:opacity-50"
              >
                {busy ? '...' : '⏹ Clock Out'}
              </button>
            )}
          </div>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap justify-between items-center gap-3 mb-3">
          <h3 className="text-lg font-semibold text-white">My Attendance</h3>
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm"
          />
        </div>

        {history && (
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{history.summary.presentDays}</p>
              <p className="text-xs text-slate-400">Days present</p>
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-yellow-400">{history.summary.lateDays}</p>
              <p className="text-xs text-slate-400">Late days</p>
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center">
              <p className="text-2xl font-bold text-white">{fmtDuration(history.summary.workedMinutes)}</p>
              <p className="text-xs text-slate-400">Total worked</p>
            </div>
          </div>
        )}

        {!history || history.records.length === 0 ? (
          <p className="text-slate-400 text-sm">No attendance records for this month.</p>
        ) : (
          <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-700">
                <tr>
                  <th className="px-4 py-3 text-white">Date</th>
                  <th className="px-4 py-3 text-white">Clock In</th>
                  <th className="px-4 py-3 text-white">Clock Out</th>
                  <th className="px-4 py-3 text-white">Worked</th>
                  <th className="px-4 py-3 text-white">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.records.map((r) => (
                  <tr key={r.id} className="border-t border-slate-700">
                    <td className="px-4 py-3 text-sm text-white">{r.workDate}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{fmtTime(r.clockIn)}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{r.clockOut ? fmtTime(r.clockOut) : 'No clock out'}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{r.clockOut ? fmtDuration(r.workedMinutes) : '—'}</td>
                    <td className="px-4 py-3">
                      {r.isLate ? (
                        <span className="px-2 py-1 rounded text-xs font-semibold bg-yellow-500/20 text-yellow-400">
                          Late {r.lateMinutes}m
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded text-xs font-semibold bg-green-500/20 text-green-400">On time</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}