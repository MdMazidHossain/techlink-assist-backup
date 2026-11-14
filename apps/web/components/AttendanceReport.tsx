'use client';
import { useCallback, useEffect, useState } from 'react';

const API = process.env.NEXT_PUBLIC_API_URL ?? '/api';

type Tab = 'daily' | 'monthly';

interface DailyRow {
  userId: string;
  name: string;
  email: string;
  department: string | null;
  designation: string | null;
  status: string;
  clockIn: string | null;
  clockOut: string | null;
  lateMinutes: number;
  workedMinutes: number;
  leaveType: string | null;
}

interface DailyData {
  date: string;
  isWeekend: boolean;
  summary: { total: number; present: number; late: number; onLeave: number; absent: number };
  rows: DailyRow[];
}

interface MonthlyRow {
  userId: string;
  name: string;
  email: string;
  department: string | null;
  designation: string | null;
  presentDays: number;
  lateDays: number;
  lateMinutes: number;
  absentDays: number;
  leaveDays: number;
  workedHours: number;
}

interface MonthlyData {
  month: string;
  workingDays: number;
  rows: MonthlyRow[];
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function todayInput() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function monthInput() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

function fmtTime(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function fmtDuration(min: number) {
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

function errorText(body: any, fallback: string) {
  if (!body) return fallback;
  if (Array.isArray(body.message)) return body.message.join(', ');
  return body.message || fallback;
}

const STATUS_STYLE: Record<string, string> = {
  PRESENT: 'bg-green-500/20 text-green-400',
  LATE: 'bg-yellow-500/20 text-yellow-400',
  ON_LEAVE: 'bg-blue-500/20 text-blue-400',
  ABSENT: 'bg-red-500/20 text-red-400',
  WEEKEND: 'bg-slate-500/20 text-slate-400',
  UPCOMING: 'bg-slate-500/20 text-slate-400',
};

const STATUS_LABEL: Record<string, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  ON_LEAVE: 'On leave',
  ABSENT: 'Absent',
  WEEKEND: 'Weekend',
  UPCOMING: 'Upcoming',
};

export default function AttendanceReport() {
  const [tab, setTab] = useState<Tab>('daily');
  const [date, setDate] = useState(todayInput());
  const [month, setMonth] = useState(monthInput());
  const [daily, setDaily] = useState<DailyData | null>(null);
  const [monthly, setMonthly] = useState<MonthlyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [forbidden, setForbidden] = useState(false);

  const load = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      window.location.href = '/login';
      return;
    }
    setLoading(true);
    setError('');
    try {
      const path = tab === 'daily' ? `/attendance/report/daily?date=${date}` : `/attendance/report/monthly?month=${month}`;
      const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(errorText(data, 'Could not load report'));
      if (tab === 'daily') setDaily(data);
      else setMonthly(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load report');
    } finally {
      setLoading(false);
    }
  }, [tab, date, month]);

  useEffect(() => {
    load();
  }, [load]);

  if (forbidden) {
    return (
      <div className="bg-red-500/10 border border-red-500/50 rounded-xl p-4">
        <p className="text-red-400 text-sm">⚠️ You don&apos;t have access to Attendance Reports. Please ask your Company Admin.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div className="flex gap-2 border-b border-slate-700">
          <button
            onClick={() => setTab('daily')}
            className={`px-4 py-2 font-semibold ${tab === 'daily' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400'}`}
          >
            📅 Daily
          </button>
          <button
            onClick={() => setTab('monthly')}
            className={`px-4 py-2 font-semibold ${tab === 'monthly' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400'}`}
          >
            🗓️ Monthly
          </button>
        </div>

        {tab === 'daily' ? (
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm"
          />
        ) : (
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm"
          />
        )}
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : tab === 'daily' ? (
        daily && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-green-400">{daily.summary.present}</p>
                <p className="text-xs text-slate-400">Present</p>
              </div>
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-yellow-400">{daily.summary.late}</p>
                <p className="text-xs text-slate-400">Late</p>
              </div>
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-blue-400">{daily.summary.onLeave}</p>
                <p className="text-xs text-slate-400">On leave</p>
              </div>
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-red-400">{daily.summary.absent}</p>
                <p className="text-xs text-slate-400">Absent</p>
              </div>
            </div>

            {daily.isWeekend && <p className="text-sm text-slate-400 mb-3">This day is a weekly holiday.</p>}

            {daily.rows.length === 0 ? (
              <p className="text-slate-400">No employees found.</p>
            ) : (
              <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-700">
                    <tr>
                      <th className="px-4 py-3 text-white">Employee</th>
                      <th className="px-4 py-3 text-white">Department</th>
                      <th className="px-4 py-3 text-white">Clock In</th>
                      <th className="px-4 py-3 text-white">Clock Out</th>
                      <th className="px-4 py-3 text-white">Worked</th>
                      <th className="px-4 py-3 text-white">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {daily.rows.map((r) => (
                      <tr key={r.userId} className="border-t border-slate-700">
                        <td className="px-4 py-3">
                          <p className="text-sm text-white">{r.name}</p>
                          <p className="text-xs text-slate-500">{r.designation || r.email}</p>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-300">{r.department || '-'}</td>
                        <td className="px-4 py-3 text-sm text-slate-300">{fmtTime(r.clockIn)}</td>
                        <td className="px-4 py-3 text-sm text-slate-300">{fmtTime(r.clockOut)}</td>
                        <td className="px-4 py-3 text-sm text-slate-300">{r.clockOut ? fmtDuration(r.workedMinutes) : '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded text-xs font-semibold ${STATUS_STYLE[r.status] || ''}`}>
                            {STATUS_LABEL[r.status] || r.status}
                            {r.status === 'LATE' ? ` ${r.lateMinutes}m` : ''}
                            {r.status === 'ON_LEAVE' && r.leaveType ? ` (${r.leaveType})` : ''}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )
      ) : (
        monthly && (
          <>
            <p className="text-sm text-slate-400 mb-3">Working days counted so far this month: {monthly.workingDays}</p>
            {monthly.rows.length === 0 ? (
              <p className="text-slate-400">No employees found.</p>
            ) : (
              <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-700">
                    <tr>
                      <th className="px-4 py-3 text-white">Employee</th>
                      <th className="px-4 py-3 text-white">Department</th>
                      <th className="px-4 py-3 text-white">Present</th>
                      <th className="px-4 py-3 text-white">Late</th>
                      <th className="px-4 py-3 text-white">Absent</th>
                      <th className="px-4 py-3 text-white">Leave</th>
                      <th className="px-4 py-3 text-white">Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthly.rows.map((r) => (
                      <tr key={r.userId} className="border-t border-slate-700">
                        <td className="px-4 py-3">
                          <p className="text-sm text-white">{r.name}</p>
                          <p className="text-xs text-slate-500">{r.designation || r.email}</p>
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-300">{r.department || '-'}</td>
                        <td className="px-4 py-3 text-sm text-green-400 font-semibold">{r.presentDays}</td>
                        <td className="px-4 py-3 text-sm text-yellow-400 font-semibold">
                          {r.lateDays}
                          {r.lateDays > 0 && <span className="text-xs text-slate-500"> ({r.lateMinutes}m)</span>}
                        </td>
                        <td className="px-4 py-3 text-sm text-red-400 font-semibold">{r.absentDays}</td>
                        <td className="px-4 py-3 text-sm text-blue-400 font-semibold">{r.leaveDays}</td>
                        <td className="px-4 py-3 text-sm text-slate-300">{r.workedHours}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}