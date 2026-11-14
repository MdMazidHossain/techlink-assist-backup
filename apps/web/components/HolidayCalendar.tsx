'use client';
import { useEffect, useState } from 'react';
import { api, pad2 } from './hrApi';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function HolidayCalendar() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [holidays, setHolidays] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = async () => {
    try {
      const d = await api('/attendance/holidays?year=' + year);
      setHolidays(Array.isArray(d) ? d : []);
    } catch (e: any) {
      setError(e.message || 'Failed to load holidays');
    }
  };

  useEffect(() => { load(); }, [year]);

  const holidayByDate: Record<string, any> = {};
  holidays.forEach((h) => { holidayByDate[h.date] = h; });

  const startWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const goPrev = () => {
    if (month === 0) { setMonth(11); setYear(year - 1); } else { setMonth(month - 1); }
  };
  const goNext = () => {
    if (month === 11) { setMonth(0); setYear(year + 1); } else { setMonth(month + 1); }
  };

  const clickDay = async (day: number) => {
    setError('');
    setSuccess('');
    const dateStr = year + '-' + pad2(month + 1) + '-' + pad2(day);
    const existing = holidayByDate[dateStr];
    try {
      if (existing) {
        if (!confirm('Delete holiday "' + existing.name + '" on ' + dateStr + '?')) return;
        await api('/attendance/holidays/' + existing.id, { method: 'DELETE' });
        setSuccess('Holiday deleted');
      } else {
        const name = prompt('Holiday name for ' + dateStr + ':');
        if (!name || !name.trim()) return;
        await api('/attendance/holidays', { method: 'POST', body: JSON.stringify({ name: name.trim(), date: dateStr }) });
        setSuccess('Holiday added');
      }
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed');
    }
  };

  const monthPrefix = year + '-' + pad2(month + 1);
  const monthHolidays = holidays.filter((h) => h.date.startsWith(monthPrefix));

  return (
    <div className="max-w-3xl">
      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {success && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{success}</div>}

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mb-4">
        <div className="flex justify-between items-center mb-4">
          <button onClick={goPrev} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm">Previous</button>
          <h3 className="text-lg font-semibold">{MONTH_NAMES[month]} {year}</h3>
          <button onClick={goNext} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm">Next</button>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-1">
          {WEEK_DAYS.map((w) => (
            <div key={w} className="text-center text-xs text-slate-400 py-1">{w}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, idx) => {
            if (day === null) return <div key={'e' + idx} />;
            const dateStr = year + '-' + pad2(month + 1) + '-' + pad2(day);
            const h = holidayByDate[dateStr];
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => clickDay(day)}
                title={h ? h.name : 'Click to add a holiday'}
                className={`h-14 rounded-lg text-sm flex flex-col items-center justify-center border ${h ? 'bg-red-500/20 border-red-500 text-red-300' : 'bg-slate-900 border-slate-700 hover:bg-slate-700'}`}
              >
                <span>{day}</span>
                {h && <span className="text-[10px] truncate max-w-full px-1">{h.name}</span>}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500 mt-3">Click a date to add a holiday. Click a red date to delete it.</p>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
        <h4 className="font-semibold mb-2">Holidays in {MONTH_NAMES[month]} {year}</h4>
        {monthHolidays.length === 0 ? (
          <p className="text-sm text-slate-400">No holidays this month.</p>
        ) : (
          <ul className="space-y-1">
            {monthHolidays.map((h) => (
              <li key={h.id} className="text-sm text-slate-300">{h.date} &mdash; {h.name}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}