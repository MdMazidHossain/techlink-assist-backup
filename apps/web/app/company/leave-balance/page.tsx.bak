'use client';
import { useEffect, useState } from 'react';
import { api } from '../../../components/hrApi';

function initials(name: string) {
  const parts = String(name || '').trim().split(/\s+/);
  return (((parts[0] || '')[0] || '') + ((parts[1] || '')[0] || '')).toUpperCase();
}

export default function LeaveBalancePage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<any>(null);
  const [allocated, setAllocated] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [sendingId, setSendingId] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const d = await api('/leave-balance?year=' + year);
        if (!cancelled) { setData(d); setError(''); }
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Failed to load leave balances');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [year, reload]);

  const openEdit = (emp: any, b: any) => {
    setFormError('');
    setAllocated(String(b.allocated));
    setEditing({ employee: emp.name, balance: b });
  };

  const save = async () => {
    setFormError('');
    setSaving(true);
    try {
      await api('/leave-balance/' + editing.balance.id, { method: 'PUT', body: JSON.stringify({ allocated: Number(allocated) }) });
      setEditing(null);
      setReload(reload + 1);
    } catch (e: any) {
      setFormError(e.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const sendReminder = async (emp: any) => {
    setError('');
    setSuccess('');
    setSendingId(emp.userId);
    try {
      await api('/leave-balance/' + emp.userId + '/remind?year=' + year, { method: 'POST', body: JSON.stringify({}) });
      setSuccess('Leave balance reminder sent to ' + emp.email);
    } catch (e: any) {
      setError(e.message || 'Failed to send reminder');
    } finally {
      setSendingId('');
    }
  };

  const employees = data
    ? data.employees.filter((e: any) => (e.name + ' ' + e.email).toLowerCase().includes(search.toLowerCase()))
    : [];

  const newRemaining = editing ? Number(allocated || 0) - editing.balance.used : 0;

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Leave Balance</h2>
        <p className="text-slate-400 text-sm mt-1">Remaining / allocated days for every employee. Click a cell to change the allocated days.</p>
      </div>

      <div className="flex flex-wrap gap-3 items-center justify-between mb-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1">
            <button onClick={() => setYear(year - 1)} className="px-3 py-1 hover:bg-slate-700 rounded text-sm font-semibold">&lt;</button>
            <span className="font-semibold w-14 text-center">{year}</span>
            <button onClick={() => setYear(year + 1)} className="px-3 py-1 hover:bg-slate-700 rounded text-sm font-semibold">&gt;</button>
          </div>
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employee or email..." className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm w-64" />
        </div>
        {data && (
          <div className="flex gap-3 text-sm">
            <div className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-2"><span className="text-slate-400">Employees</span> <span className="font-semibold ml-1">{employees.length}</span></div>
            <div className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-2"><span className="text-slate-400">Leave types</span> <span className="font-semibold ml-1">{data.policies.length}</span></div>
          </div>
        )}
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {success && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{success}</div>}
      {loading && <p className="text-slate-400 mb-3">Loading...</p>}

      {data && (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap sticky left-0 z-10 bg-slate-700">Employee</th>
                <th className="px-4 py-3 whitespace-nowrap text-sm">Email</th>
                {data.policies.map((p: any) => (
                  <th key={p.id} className="px-4 py-3 text-sm whitespace-nowrap">
                    {p.name}
                    <span className="block text-[11px] font-normal text-slate-400">{p.totalDays} days / year</span>
                  </th>
                ))}
                <th className="px-4 py-3 text-sm whitespace-nowrap">Reminder</th>
              </tr>
            </thead>
            <tbody>
              {employees.length === 0 && (
                <tr><td colSpan={data.policies.length + 3} className="px-4 py-6 text-slate-400 text-center">No employees found.</td></tr>
              )}
              {employees.map((emp: any) => (
                <tr key={emp.userId} className="border-t border-slate-700 hover:bg-slate-700/20">
                  <td className="px-4 py-3 text-sm whitespace-nowrap sticky left-0 z-10 bg-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-blue-600/30 text-blue-300 flex items-center justify-center text-xs font-bold">{initials(emp.name)}</div>
                      <span className="font-medium">{emp.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-400 whitespace-nowrap">{emp.email}</td>
                  {data.policies.map((p: any) => {
                    const b = emp.balances.find((x: any) => x.leavePolicyId === p.id);
                    if (!b) return <td key={p.id} className="px-4 py-3 text-sm text-slate-500">-</td>;
                    const pct = b.allocated > 0 ? Math.min(100, Math.round((b.used / b.allocated) * 100)) : 0;
                    const bar = pct >= 100 ? 'bg-red-500' : pct >= 75 ? 'bg-yellow-500' : 'bg-green-500';
                    const empty = b.allocated > 0 && b.remaining <= 0;
                    return (
                      <td key={p.id} className="px-3 py-2 text-sm whitespace-nowrap">
                        <button onClick={() => openEdit(emp, b)} title="Click to edit allocated days" className="w-28 text-left rounded-lg px-2 py-1.5 hover:bg-slate-700/60 transition">
                          {b.allocated === 0 ? (
                            <span className="font-semibold text-slate-500">-</span>
                          ) : (
                            <>
                              <div className="flex items-baseline justify-between">
                                <span className={empty ? 'font-bold text-red-400' : 'font-bold'}>{b.remaining}</span>
                                <span className="text-xs text-slate-500">/ {b.allocated}</span>
                              </div>
                              <div className="h-1.5 bg-slate-700 rounded-full mt-1.5 overflow-hidden">
                                <div className={'h-full ' + bar} style={{ width: pct + '%' }} />
                              </div>
                            </>
                          )}
                          <span className="block text-[11px] text-slate-500 mt-1">used {b.used}</span>
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <button onClick={() => sendReminder(emp)} disabled={sendingId === emp.userId} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-semibold disabled:opacity-50">
                      {sendingId === emp.userId ? 'Sending...' : 'Send Reminder'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-sm w-full">
            <h3 className="text-xl font-bold mb-1">{editing.balance.name}</h3>
            <p className="text-sm text-slate-400 mb-4">{editing.employee} - {year}</p>
            {formError && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{formError}</div>}

            <div className="grid grid-cols-3 gap-3 mb-4 text-sm">
              <div className="bg-slate-900 rounded-lg p-3"><p className="text-xs text-slate-400">Used</p><p className="text-lg font-semibold">{editing.balance.used}</p></div>
              <div className="bg-slate-900 rounded-lg p-3"><p className="text-xs text-slate-400">Carried</p><p className="text-lg font-semibold">{editing.balance.carriedForward}</p></div>
              <div className="bg-slate-900 rounded-lg p-3"><p className="text-xs text-slate-400">Remaining</p><p className={'text-lg font-semibold ' + (newRemaining < 0 ? 'text-red-400' : 'text-green-400')}>{newRemaining}</p></div>
            </div>

            <label className="block text-sm font-medium mb-2">Allocated days</label>
            <input type="number" min={0} value={allocated} onChange={(e) => setAllocated(e.target.value)} className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg mb-5" />

            <div className="flex gap-2">
              <button onClick={save} disabled={saving} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
              <button onClick={() => setEditing(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}