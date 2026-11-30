'use client';
import { useEffect, useState } from 'react';
import SearchBar from './SearchBar';
import { api, todayString, currentMonthString, formatTime, formatMinutes, STATUS_STYLES, STATUS_LABELS, downloadBlob } from './hrApi';

const EDIT_STATUSES = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'LATE', label: 'Late' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'ON_LEAVE', label: 'On Leave (paid)' },
  { value: 'UNPAID_LEAVE', label: 'Unpaid Leave' },
];

function toHM(iso: any): string {
  if (!iso) return '';
  const d = new Date(iso);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

export default function AttendanceReports({ canEdit = false }: { canEdit?: boolean }) {
  const [tab, setTab] = useState<'daily' | 'monthly'>('daily');
  const [date, setDate] = useState(todayString());
  const [month, setMonth] = useState(currentMonthString());
  const [daily, setDaily] = useState<any>(null);
  const [monthly, setMonthly] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<any>(null);
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // ----- "View Details": one employee, whole month -----
  const [detailUser, setDetailUser] = useState<any>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailDl, setDetailDl] = useState('');

  const detailQuery = () => 'month=' + month.slice(5, 7) + '&year=' + month.slice(0, 4);

  const openDetail = async (u: any) => {
    setDetailUser(u);
    setDetail(null);
    setDetailError('');
    setDetailBusy(true);
    try {
      const d = await api('/attendance/employee/' + u.userId + '/monthly?' + detailQuery());
      setDetail(d);
    } catch (e: any) {
      setDetailError(e.message || 'Failed to load details');
    } finally {
      setDetailBusy(false);
    }
  };

  const closeDetail = () => {
    setDetailUser(null);
    setDetail(null);
    setDetailError('');
  };

  const downloadDetail = async (format: 'csv' | 'pdf') => {
    if (!detailUser) return;
    setDetailDl(format);
    try {
      const safe = String(detailUser.name || 'employee').replace(/[^A-Za-z0-9]+/g, '-');
      await downloadBlob(
        '/attendance/export/employee/' + detailUser.userId + '/monthly?' + detailQuery() + '&format=' + format,
        'attendance-' + safe + '-' + month + '.' + format,
      );
    } finally {
      setDetailDl('');
    }
  };

  const downloadReport = async (format: 'csv' | 'pdf') => {
    setError('');
    setDownloading(format);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        window.location.href = '/login';
        return;
      }
      const base = process.env.NEXT_PUBLIC_API_URL ?? '/api';
      const query = tab === 'daily' ? 'daily?date=' + date : 'monthly?month=' + month;
      const res = await fetch(base + '/attendance/export/' + query + '&format=' + format, {
        headers: { Authorization: 'Bearer ' + token },
      });
      if (!res.ok) {
        let msg = 'Download failed';
        try {
          const body = await res.json();
          if (body && body.message) msg = Array.isArray(body.message) ? body.message.join(', ') : body.message;
        } catch {}
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'attendance-' + tab + '-' + (tab === 'daily' ? date : month) + '.' + format;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      setError(e.message || 'Download failed');
    } finally {
      setDownloading('');
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        if (tab === 'daily') {
          const d = await api('/attendance/report/daily?date=' + date + '&search=' + encodeURIComponent(search) + '&status=' + statusFilter);
          if (!cancelled) setDaily(d);
        } else {
          const m = await api('/attendance/report/monthly?month=' + month + '&search=' + encodeURIComponent(search));
          if (!cancelled) setMonthly(m);
        }
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Failed to load report');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [tab, date, month, reload, search, statusFilter]);

  const openEdit = (r: any) => {
    setEditError('');
    const known = EDIT_STATUSES.some((s) => s.value === r.status);
    setEditing({
      userId: r.userId,
      name: r.name,
      date: daily.date,
      status: known ? r.status : 'PRESENT',
      clockIn: toHM(r.clockIn),
      clockOut: toHM(r.clockOut),
      note: r.note || '',
      edited: !!r.edited,
    });
  };

  const saveEdit = async () => {
    setEditError('');
    setSaving(true);
    try {
      await api('/attendance/edit', {
        method: 'PUT',
        body: JSON.stringify({
          userId: editing.userId,
          date: editing.date,
          status: editing.status,
          clockIn: editing.clockIn || null,
          clockOut: editing.clockOut || null,
          note: editing.note || null,
        }),
      });
      setEditing(null);
      setReload(reload + 1);
    } catch (e: any) {
      setEditError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const resetEdit = async () => {
    if (!confirm('Remove the manual edit and go back to the automatic status?')) return;
    setEditError('');
    setSaving(true);
    try {
      await api('/attendance/edit/' + editing.userId + '/' + editing.date, { method: 'DELETE' });
      setEditing(null);
      setReload(reload + 1);
    } catch (e: any) {
      setEditError(e.message || 'Failed to reset');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 items-center mb-4">
        <button onClick={() => setTab('daily')} className={`px-4 py-2 rounded-lg text-sm font-semibold ${tab === 'daily' ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}>Daily Report</button>
        <button onClick={() => setTab('monthly')} className={`px-4 py-2 rounded-lg text-sm font-semibold ${tab === 'monthly' ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}>Monthly Report</button>
        {tab === 'daily' ? (
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm" />
        ) : (
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm" />
        )}
              <div className="flex gap-2 ml-auto">
          <button
            onClick={() => downloadReport('csv')}
            disabled={downloading !== '' || loading}
            className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
          >
            {downloading === 'csv' ? 'Preparing...' : '📥 Download Excel'}
          </button>
          <button
            onClick={() => downloadReport('pdf')}
            disabled={downloading !== '' || loading}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
          >
            {downloading === 'pdf' ? 'Preparing...' : '📄 Download PDF'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center mb-4">
        <SearchBar onSearch={setSearch} placeholder="Search by name or email..." />
        {tab === 'daily' && (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
            <option value="">All Status</option>
            <option value="PRESENT">Present</option>
            <option value="LATE">Late</option>
            <option value="ABSENT">Absent</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="UNPAID_LEAVE">Unpaid Leave</option>
            <option value="WEEKLY_OFF">Weekly Off</option>
            <option value="HOLIDAY">Holiday</option>
            <option value="EXEMPT">Exempt</option>
          </select>
        )}
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {loading && <p className="text-slate-400 mb-3">Loading...</p>}

      {tab === 'daily' && daily && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <p className="text-xs text-slate-400">Present</p>
              <p className="text-2xl font-bold text-green-400">{daily.counts.present}</p>
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <p className="text-xs text-slate-400">Late</p>
              <p className="text-2xl font-bold text-yellow-400">{daily.counts.late}</p>
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <p className="text-xs text-slate-400">Absent</p>
              <p className="text-2xl font-bold text-red-400">{daily.counts.absent}</p>
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <p className="text-xs text-slate-400">On Leave</p>
              <p className="text-2xl font-bold text-blue-400">{daily.counts.onLeave}</p>
            </div>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-700">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Clock In</th>
                  <th className="px-4 py-3">Clock Out</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Late by</th>
                  <th className="px-4 py-3">Worked</th>
                  {canEdit && <th className="px-4 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {daily.rows.length === 0 && (
                  <tr><td colSpan={canEdit ? 9 : 8} className="px-4 py-6 text-slate-400 text-center">{(search || statusFilter) ? 'No results found' : 'No employees found.'}</td></tr>
                )}
                {daily.rows.map((r: any) => (
                  <tr key={r.userId} className="border-t border-slate-700">
                    <td className="px-4 py-3 text-sm">{r.name}<p className="text-xs text-slate-500">{(r.shiftName ? r.shiftName + ' | ' : '') + r.email}</p></td>
                    <td className="px-4 py-3 text-sm">{r.designation || '-'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${STATUS_STYLES[r.status] || ''}`}>{STATUS_LABELS[r.status] || r.status}</span>
                      {r.edited && <span className="ml-2 text-[10px] text-orange-400">edited</span>}
                    </td>
                    <td className="px-4 py-3 text-sm">{formatTime(r.clockIn)}</td>
                    <td className="px-4 py-3 text-sm">{formatTime(r.clockOut)}</td>
                    <td className="px-4 py-3 text-xs text-slate-300 max-w-[220px]">
                      {r.clockInLocation || r.clockOutLocation ? (
                        <div>
                          {r.clockInLocation && <p className="break-words" title={r.clockInLocation}>{'In: ' + r.clockInLocation}</p>}
                          {r.clockOutLocation && <p className="break-words text-slate-400" title={r.clockOutLocation}>{'Out: ' + r.clockOutLocation}</p>}
                        </div>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-3 text-sm">{r.lateMinutes ? r.lateMinutes + ' min' : '-'}</td>
                    <td className="px-4 py-3 text-sm">{formatMinutes(r.workedMinutes)}</td>
                    {canEdit && (
                      <td className="px-4 py-3">
                        <button onClick={() => openEdit(r)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Edit</button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'monthly' && monthly && (
        <>
          <p className="text-sm text-slate-400 mb-3">
            Default working days: <span className="text-white font-semibold">{monthly.totalWorkingDays}</span>
            {' '}| Holidays: <span className="text-white font-semibold">{monthly.holidays.length}</span>
          </p>
          <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-700">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Working days</th>
                  <th className="px-4 py-3">Present</th>
                  <th className="px-4 py-3">Late</th>
                  <th className="px-4 py-3">On Leave</th>
                  <th className="px-4 py-3">Unpaid Leave</th>
                  <th className="px-4 py-3">Absent</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody>
                {monthly.users.length === 0 && (
                  <tr><td colSpan={8} className="px-4 py-6 text-slate-400 text-center">{search ? 'No results found' : 'No employees found.'}</td></tr>
                )}
                {monthly.users.map((u: any) => (
                  <tr key={u.userId} className="border-t border-slate-700">
                    <td className="px-4 py-3 text-sm">{u.name}{u.exemptFromAttendance && <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-semibold bg-green-500/20 text-green-400">Exempt</span>}<p className="text-xs text-slate-500">{(u.shiftName ? u.shiftName + ' | ' : '') + (u.designation || u.email)}</p></td>
                    <td className="px-4 py-3 text-sm">{u.totalWorkingDays}</td>
                    <td className="px-4 py-3 text-sm text-green-400">{u.summary.present}</td>
                    <td className="px-4 py-3 text-sm text-yellow-400">{u.summary.late}</td>
                    <td className="px-4 py-3 text-sm text-blue-400">{u.summary.onLeave}</td>
                    <td className="px-4 py-3 text-sm text-purple-400">{u.summary.unpaidLeave}</td>
                    <td className="px-4 py-3 text-sm text-red-400">{u.summary.absent}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => openDetail(u)} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold whitespace-nowrap">View Details</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {detailUser && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-5xl w-full max-h-[90vh] flex flex-col">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-xl font-bold">{detailUser.name}</h3>
                <p className="text-sm text-slate-400">{month + ' | ' + (detailUser.designation || detailUser.email)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => downloadDetail('csv')} disabled={detailDl !== '' || !detail} className="px-3 py-2 bg-green-600 hover:bg-green-500 rounded-lg text-sm font-semibold disabled:opacity-50">
                  {detailDl === 'csv' ? 'Preparing...' : '📥 Excel'}
                </button>
                <button onClick={() => downloadDetail('pdf')} disabled={detailDl !== '' || !detail} className="px-3 py-2 bg-red-600 hover:bg-red-500 rounded-lg text-sm font-semibold disabled:opacity-50">
                  {detailDl === 'pdf' ? 'Preparing...' : '📄 PDF'}
                </button>
                <button onClick={closeDetail} className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold">Close</button>
              </div>
            </div>

            {detailError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-3 text-sm">{detailError}</div>}
            {detailBusy && <p className="text-slate-400 mb-3">Loading...</p>}

            {detail && (
              <>
                <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mb-4">
                  <div className="bg-slate-900 rounded-lg p-3"><p className="text-xs text-slate-400">Present</p><p className="text-lg font-bold text-green-400">{detail.summary.present}</p></div>
                  <div className="bg-slate-900 rounded-lg p-3"><p className="text-xs text-slate-400">Late</p><p className="text-lg font-bold text-yellow-400">{detail.summary.late}</p></div>
                  <div className="bg-slate-900 rounded-lg p-3"><p className="text-xs text-slate-400">Absent</p><p className="text-lg font-bold text-red-400">{detail.summary.absent}</p></div>
                  <div className="bg-slate-900 rounded-lg p-3"><p className="text-xs text-slate-400">On Leave</p><p className="text-lg font-bold text-blue-400">{detail.summary.onLeave}</p></div>
                  <div className="bg-slate-900 rounded-lg p-3"><p className="text-xs text-slate-400">Unpaid Leave</p><p className="text-lg font-bold text-purple-400">{detail.summary.unpaidLeave}</p></div>
                  <div className="bg-slate-900 rounded-lg p-3"><p className="text-xs text-slate-400">Total worked</p><p className="text-lg font-bold">{formatMinutes(detail.days.reduce((a: number, d: any) => a + (d.workedMinutes || 0), 0))}</p></div>
                </div>

                <div className="overflow-auto border border-slate-700 rounded-lg">
                  <table className="w-full text-left">
                    <thead className="bg-slate-700 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-sm">Date</th>
                        <th className="px-3 py-2 text-sm">Status</th>
                        <th className="px-3 py-2 text-sm">Clock In</th>
                        <th className="px-3 py-2 text-sm">Clock Out</th>
                        <th className="px-3 py-2 text-sm">Late by</th>
                        <th className="px-3 py-2 text-sm">Worked</th>
                        <th className="px-3 py-2 text-sm">Location</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.days.map((d: any) => (
                        <tr key={d.date} className="border-t border-slate-700">
                          <td className="px-3 py-2 text-sm whitespace-nowrap">{d.date}<span className="text-xs text-slate-500">{' ' + new Date(d.date + 'T00:00:00').toLocaleDateString([], { weekday: 'short' })}</span></td>
                          <td className="px-3 py-2">
                            <span className={'px-2 py-1 rounded text-xs font-semibold ' + (STATUS_STYLES[d.status] || '')}>{STATUS_LABELS[d.status] || d.status}</span>
                            {d.edited && <span className="ml-2 text-[10px] text-orange-400">edited</span>}
                          </td>
                          <td className="px-3 py-2 text-sm">{formatTime(d.clockIn)}</td>
                          <td className="px-3 py-2 text-sm">{formatTime(d.clockOut)}</td>
                          <td className="px-3 py-2 text-sm">{d.lateMinutes ? d.lateMinutes + ' min' : '-'}</td>
                          <td className="px-3 py-2 text-sm">{formatMinutes(d.workedMinutes)}</td>
                          <td className="px-3 py-2 text-xs text-slate-300 max-w-[260px]">
                            {d.clockInLocation || d.clockOutLocation ? (
                              <div>
                                {d.clockInLocation && <p className="break-words">{'In: ' + d.clockInLocation}</p>}
                                {d.clockOutLocation && <p className="break-words text-slate-400">{'Out: ' + d.clockOutLocation}</p>}
                              </div>
                            ) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-1">Edit attendance</h3>
            <p className="text-sm text-slate-400 mb-4">{editing.name} - {editing.date}</p>

            {editError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{editError}</div>}

            <label className="block text-sm font-medium mb-2">Status</label>
            <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg mb-4">
              {EDIT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-sm font-medium mb-2">Clock In (optional)</label>
                <input type="time" value={editing.clockIn} onChange={(e) => setEditing({ ...editing, clockIn: e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Clock Out (optional)</label>
                <input type="time" value={editing.clockOut} onChange={(e) => setEditing({ ...editing, clockOut: e.target.value })} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
              </div>
            </div>

            <label className="block text-sm font-medium mb-2">Note (optional)</label>
            <input type="text" value={editing.note} onChange={(e) => setEditing({ ...editing, note: e.target.value })} placeholder="Reason for the change" className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg mb-5" />

            <div className="flex flex-wrap gap-2">
              <button onClick={saveEdit} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
              {editing.edited && <button onClick={resetEdit} disabled={saving} className="px-4 py-2 bg-orange-600 hover:bg-orange-500 rounded-lg font-semibold disabled:opacity-50">Reset to automatic</button>}
              <button onClick={() => setEditing(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}