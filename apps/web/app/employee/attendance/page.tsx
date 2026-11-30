'use client';
import { useEffect, useState } from 'react';
import { api, hasPermission, currentMonthString, formatTime, formatMinutes, STATUS_STYLES, STATUS_LABELS } from '../../../components/hrApi';
import AttendanceReports from '../../../components/AttendanceReports';
import AttendanceCorrection from '../../../components/AttendanceCorrection';

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const CELL_STYLES: Record<string, string> = {
  PRESENT: 'bg-green-500/15 border-green-600/50',
  LATE: 'bg-yellow-500/15 border-yellow-600/50',
  ABSENT: 'bg-red-500/15 border-red-600/50',
  ON_LEAVE: 'bg-blue-500/15 border-blue-600/50',
  UNPAID_LEAVE: 'bg-purple-500/15 border-purple-600/50',
  HOLIDAY: 'bg-slate-700/50 border-slate-600',
  WEEKLY_OFF: 'bg-slate-700/30 border-slate-700',
  PENDING: 'bg-slate-900 border-slate-700',
  EXEMPT: 'bg-green-500/15 border-green-600/50',
};

export default function EmployeeAttendancePage() {
  const [perms, setPerms] = useState<any>(null);
  const [today, setToday] = useState<any>(null);
  const [mine, setMine] = useState<any>(null);
  const [month, setMonth] = useState(currentMonthString());
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const loadMine = async (p: any, m: string) => {
    if (!hasPermission(p, 'USE_ATTENDANCE')) return;
    const [t, mm] = await Promise.all([api('/attendance/today'), api('/attendance/my?month=' + m)]);
    setToday(t);
    setMine(mm);
  };

  useEffect(() => {
    (async () => {
      try {
        let p = perms;
        if (p === null) {
          const r = await api('/users/me/permissions');
          p = r.permissions;
          setPerms(p);
        }
        await loadMine(p, month);
      } catch (e: any) {
        setErr(e.message || 'Failed to load');
      } finally {
        setLoading(false);
      }
    })();
  }, [month]);

  const act = async (kind: 'clock-in' | 'clock-out') => {
    setErr(''); setMsg(''); setBusy(true);
    try {
      await api('/attendance/' + kind, { method: 'POST', body: JSON.stringify({}) });
      setMsg(kind === 'clock-in' ? 'You are clocked in. Have a great day!' : 'You are clocked out. See you next time!');
      await loadMine(perms, month);
    } catch (e: any) {
      setErr(e.message || 'Failed');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="p-8"><p className="text-slate-400">Loading...</p></div>;

  const canUse = hasPermission(perms, 'USE_ATTENDANCE');
  const canReports = hasPermission(perms, 'VIEW_ATTENDANCE_REPORTS');
  const att = today ? today.attendance : null;
  const isOpen = !!att && !att.clockOut;
  const isDone = !!att && !!att.clockOut;

  let statusText = 'Not clocked in';
  let statusCls = 'bg-slate-600/30 text-slate-300';
  if (isOpen) { statusText = 'Working since ' + formatTime(att.clockIn); statusCls = 'bg-green-500/20 text-green-400'; }
  if (isDone) { statusText = 'Day completed'; statusCls = 'bg-blue-500/20 text-blue-400'; }

  let elapsedMin = 0;
  if (isOpen) elapsedMin = Math.max(0, Math.floor((now.getTime() - new Date(att.clockIn).getTime()) / 60000));
  if (isDone) elapsedMin = att.workedMinutes || 0;

  // calendar cells
  const parts = month.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const startWeekday = new Date(y, m - 1, 1).getDay();
  const dayMap: Record<string, any> = {};
  if (mine) mine.days.forEach((d: any) => { dayMap[d.date] = d; });
  const cells: (any | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  if (mine) mine.days.forEach((d: any) => cells.push(d));

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Attendance</h2>
        <p className="text-slate-400 text-sm mt-1">Your daily clock in, clock out and attendance history</p>
      </div>

      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      {!canUse && !canReports && (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-300">You do not have access to Attendance yet. Ask your Company Admin to enable it for you.</p>
        </div>
      )}

      {canUse && today && (
        <>
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5 md:p-8 mb-6">
            <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
              <div>
                <p className="text-sm text-slate-400">{now.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                <p className="text-4xl md:text-5xl font-bold tracking-tight mt-1">{now.toLocaleTimeString()}</p>
                <p className="text-sm text-slate-400 mt-2">
                  {today.settings.shiftName ? today.settings.shiftName + ' - ' : ''}Office hours {today.settings.workStartTime} - {today.settings.workEndTime} (grace {today.settings.gracePeriodMinutes} min)
                </p>
                {today.holiday && <p className="text-sm text-blue-400 mt-1">Holiday: {today.holiday}</p>}
                {today.isWeeklyOff && <p className="text-sm text-blue-400 mt-1">Today is your weekly off day.</p>}
              </div>
              <span className={`px-4 py-2 rounded-full text-sm font-semibold ${statusCls}`}>{statusText}</span>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="bg-slate-900 rounded-xl p-4">
                <p className="text-xs text-slate-400">Clock In</p>
                <p className="text-xl font-semibold">{att ? formatTime(att.clockIn) : '-'}</p>
                {att && att.isLate && <p className="text-xs text-yellow-400">Late by {att.lateMinutes} min</p>}
              </div>
              <div className="bg-slate-900 rounded-xl p-4">
                <p className="text-xs text-slate-400">Clock Out</p>
                <p className="text-xl font-semibold">{att && att.clockOut ? formatTime(att.clockOut) : '-'}</p>
              </div>
              <div className="bg-slate-900 rounded-xl p-4">
                <p className="text-xs text-slate-400">{isOpen ? 'Working time' : 'Worked'}</p>
                <p className="text-xl font-semibold">{att ? formatMinutes(elapsedMin) : '-'}</p>
              </div>
            </div>

            {!att && (
              <button onClick={() => act('clock-in')} disabled={busy} className="w-full py-5 text-xl font-bold bg-green-600 hover:bg-green-500 rounded-2xl disabled:opacity-50">Clock In</button>
            )}
            {isOpen && (
              <button onClick={() => act('clock-out')} disabled={busy} className="w-full py-5 text-xl font-bold bg-red-600 hover:bg-red-500 rounded-2xl disabled:opacity-50">Clock Out</button>
            )}
            {isDone && (
              <button disabled className="w-full py-5 text-xl font-bold bg-slate-700 rounded-2xl opacity-60">Completed for today</button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="text-lg font-semibold">Attendance History</h3>
            <div className="flex flex-wrap gap-2 items-center">
              <button onClick={() => setView('calendar')} className={`px-3 py-2 rounded-lg text-sm font-semibold ${view === 'calendar' ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}>Calendar</button>
              <button onClick={() => setView('list')} className={`px-3 py-2 rounded-lg text-sm font-semibold ${view === 'list' ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}>List</button>
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm" />
            </div>
          </div>

          <AttendanceCorrection />

          {mine && mine.summary && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400">Present</p><p className="text-xl font-bold text-green-400">{mine.summary.present}</p></div>
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400">Late</p><p className="text-xl font-bold text-yellow-400">{mine.summary.late}</p></div>
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400">On Leave</p><p className="text-xl font-bold text-blue-400">{mine.summary.onLeave + mine.summary.unpaidLeave}</p></div>
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400">Absent</p><p className="text-xl font-bold text-red-400">{mine.summary.absent}</p></div>
              <div className="bg-slate-800 border border-slate-700 rounded-xl p-3"><p className="text-xs text-slate-400">Working days</p><p className="text-xl font-bold">{mine.totalWorkingDays}</p></div>
            </div>
          )}

          {view === 'calendar' && mine && (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-3 md:p-4 mb-10">
              <div className="grid grid-cols-7 gap-1 mb-1">
                {WEEK.map((w) => <div key={w} className="text-center text-xs text-slate-400 py-1">{w}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {cells.map((d, idx) => {
                  if (!d) return <div key={'e' + idx} />;
                  return (
                    <div key={d.date} className={`min-h-[64px] rounded-lg border p-1 text-xs ${CELL_STYLES[d.status] || CELL_STYLES.PENDING}`} title={(STATUS_LABELS[d.status] || '') + (d.clockIn ? ' | In ' + formatTime(d.clockIn) : '')}>
                      <p className="font-semibold">{parseInt(d.date.slice(8, 10), 10)}</p>
                      {d.status !== 'PENDING' && <p className="text-[10px] leading-tight">{STATUS_LABELS[d.status]}</p>}
                      {d.clockIn && <p className="text-[10px] text-slate-400">{formatTime(d.clockIn)}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view === 'list' && (
            <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto mb-10">
              <table className="w-full text-left">
                <thead className="bg-slate-700">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Clock In</th>
                    <th className="px-4 py-3">Clock Out</th>
                    <th className="px-4 py-3">Worked</th>
                  </tr>
                </thead>
                <tbody>
                  {mine && mine.days.map((d: any) => (
                    <tr key={d.date} className="border-t border-slate-700">
                      <td className="px-4 py-2 text-sm">{d.date}</td>
                      <td className="px-4 py-2"><span className={`px-2 py-1 rounded text-xs font-semibold ${STATUS_STYLES[d.status] || ''}`}>{STATUS_LABELS[d.status] || d.status}</span></td>
                      <td className="px-4 py-2 text-sm">{formatTime(d.clockIn)}</td>
                      <td className="px-4 py-2 text-sm">{formatTime(d.clockOut)}</td>
                      <td className="px-4 py-2 text-sm">{formatMinutes(d.workedMinutes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {canReports && (
        <div>
          <h3 className="text-xl font-bold mb-3">Attendance Reports</h3>
          <AttendanceReports />
        </div>
      )}
    </div>
  );
}