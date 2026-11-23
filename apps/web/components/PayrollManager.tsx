'use client';
import { useEffect, useState } from 'react';
import { api, currentMonthString, openPayslip, downloadBlob } from './hrApi';
import PayslipEditor from './PayslipEditor';
import SearchBar from './SearchBar';

const money = (n: any) => Number(n || 0).toFixed(2);

export default function PayrollManager() {
  const [month, setMonth] = useState(currentMonthString());
  const [slips, setSlips] = useState<any[]>([]);
  const [structure, setStructure] = useState<any[]>([]);
  const [edit, setEdit] = useState<Record<string, any>>({});
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [editSlip, setEditSlip] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadSlips = async () => {
    try {
      const d = await api('/payroll/list?month=' + month + '&search=' + encodeURIComponent(search) + '&status=' + statusFilter);
      setSlips(Array.isArray(d) ? d : []);
    } catch (e: any) {
      setErr(e.message || 'Failed to load salary slips');
    }
  };

  const loadStructure = async () => {
    try {
      const d = await api('/payroll/salary-structure');
      const rows = Array.isArray(d) ? d : [];
      setStructure(rows);
      const next: Record<string, any> = {};
      rows.forEach((u: any) => {
        const a = u.allowances && typeof u.allowances === 'object' ? u.allowances : {};
        next[u.id] = {
          baseSalary: String(u.baseSalary || 0),
          houseRent: String(a.houseRent || 0),
          medical: String(a.medical || 0),
          transport: String(a.transport || 0),
          other: String(a.other || 0),
          overtimeRate: String(u.overtimeRate || 0),
        };
      });
      setEdit(next);
    } catch (e: any) {
      setErr(e.message || 'Failed to load salary structure');
    }
  };

  useEffect(() => { loadStructure(); }, []);
  useEffect(() => { loadSlips(); }, [month, search, statusFilter]);

  const setField = (id: string, field: string, value: string) => {
    setEdit({ ...edit, [id]: { ...edit[id], [field]: value } });
  };

  const saveSalary = async (id: string) => {
    setErr(''); setMsg('');
    const e = edit[id];
    try {
      await api('/payroll/salary/' + id, {
        method: 'PUT',
        body: JSON.stringify({
          baseSalary: Number(e.baseSalary),
          overtimeRate: Number(e.overtimeRate),
          allowances: {
            houseRent: Number(e.houseRent),
            medical: Number(e.medical),
            transport: Number(e.transport),
            other: Number(e.other),
          },
        }),
      });
      setMsg('Salary saved');
    } catch (ex: any) {
      setErr(ex.message || 'Failed to save salary');
    }
  };

  const generate = async () => {
    if (!confirm('Generate salary slips for ' + month + '? Existing slips for this month will be recalculated (bonus and overtime hours are kept).')) return;
    setErr(''); setMsg(''); setBusy(true);
    try {
      const r = await api('/payroll/generate', { method: 'POST', body: JSON.stringify({ month }) });
      setMsg('Generated ' + r.generated + ' slip(s). Skipped ' + r.skipped + ' employee(s) with no base salary.');
      await loadSlips();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to generate payroll');
    } finally {
      setBusy(false);
    }
  };

  const exportSheet = async () => {
    setErr(''); setMsg(''); setBusy(true);
    try {
      await downloadBlob('/payroll/export?month=' + month, 'hr-sheet-' + month + '.csv');
      await loadSlips();
      setMsg('HR sheet downloaded (opens in Excel).');
    } catch (ex: any) {
      setErr(ex.message || 'Failed to download HR sheet');
    } finally {
      setBusy(false);
    }
  };

  const reportEmail = (r: any) => {
    if (!r.smtpConfigured) {
      setErr('Email is not set up on the server (SMTP is not configured), so nothing was sent.');
    } else {
      setMsg('Email sent to ' + r.attempted + ' employee(s). Check the API server log if someone did not receive it.');
    }
  };

  const sendAll = async () => {
    if (!confirm('Email salary slips of ' + month + ' to all employees?')) return;
    setErr(''); setMsg(''); setBusy(true);
    try {
      const r = await api('/payroll/send-emails', { method: 'POST', body: JSON.stringify({ month }) });
      reportEmail(r);
      await loadSlips();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to send emails');
    } finally {
      setBusy(false);
    }
  };

  const sendOne = async (id: string) => {
    setErr(''); setMsg('');
    try {
      const r = await api('/payroll/' + id + '/send-email', { method: 'POST', body: JSON.stringify({}) });
      reportEmail(r);
      await loadSlips();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to send email');
    }
  };

  const setBonus = async (slip: any) => {
    const v = prompt('Bonus amount for ' + slip.userName + ':', String(slip.bonus || 0));
    if (v === null) return;
    setErr(''); setMsg('');
    try {
      await api('/payroll/' + slip.id + '/bonus', { method: 'PATCH', body: JSON.stringify({ bonus: Number(v) }) });
      setMsg('Bonus updated');
      await loadSlips();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to update bonus');
    }
  };

  const setOvertime = async (slip: any) => {
    const v = prompt('Overtime hours for ' + slip.userName + ' (rate ' + money(slip.overtimeRate) + ' per hour):', String(slip.overtimeHours || 0));
    if (v === null) return;
    setErr(''); setMsg('');
    try {
      await api('/payroll/' + slip.id + '/overtime', { method: 'PATCH', body: JSON.stringify({ hours: Number(v) }) });
      setMsg('Overtime updated');
      await loadSlips();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to update overtime');
    }
  };

  const inputCls = 'w-24 px-2 py-1 bg-slate-900 border border-slate-700 rounded text-sm';

  return (
    <div>
      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mb-6">
        <h3 className="text-lg font-semibold mb-3">Payroll</h3>
        <div className="flex flex-wrap gap-2 items-center">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm" />
          <button onClick={generate} disabled={busy} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm disabled:opacity-50">Generate Payroll</button>
          <button onClick={exportSheet} disabled={busy} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-semibold text-sm disabled:opacity-50">Download HR Sheet (Excel/CSV)</button>
          <button onClick={sendAll} disabled={busy || slips.length === 0} className="px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg font-semibold text-sm disabled:opacity-50">Email All Slips</button>
        </div>
        <p className="text-xs text-slate-500 mt-2">
          Net Pay = Base Salary + Allowances + (Overtime Hours x Overtime Rate) + Bonus - Absence Deduction.
          Deduction = (Base Salary / Working Days) x (Absent + Unpaid Leave + Late-as-absent days).
        </p>
      </div>

      <div className="flex flex-wrap gap-2 items-center mb-4">
        <SearchBar onSearch={setSearch} placeholder="Search by name or email..." />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
          <option value="">All (Email Status)</option>
          <option value="SENT">Email Sent</option>
          <option value="NOT_SENT">Not Sent</option>
        </select>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto mb-8">
        <table className="w-full text-left">
          <thead className="bg-slate-700">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Base</th>
              <th className="px-4 py-3">Allowances</th>
              <th className="px-4 py-3">Overtime</th>
              <th className="px-4 py-3">Bonus</th>
              <th className="px-4 py-3">Deduction</th>
              <th className="px-4 py-3">Net Pay</th>
              <th className="px-4 py-3">Emailed</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {slips.length === 0 && (
              <tr><td colSpan={9} className="px-4 py-6 text-slate-400 text-center">{(search || statusFilter) ? 'No results found' : 'No salary slips for ' + month + '. Click Generate Payroll.'}</td></tr>
            )}
            {slips.map((s) => (
              <tr key={s.id} className="border-t border-slate-700">
                <td className="px-4 py-3 text-sm">{s.userName}<p className="text-xs text-slate-500">{s.designation || s.userEmail}</p></td>
                <td className="px-4 py-3 text-sm">{money(s.baseSalary)}</td>
                <td className="px-4 py-3 text-sm">{money(s.totalAllowances)}</td>
                <td className="px-4 py-3 text-sm">{money(s.overtimePay)}<p className="text-xs text-slate-500">{s.overtimeHours || 0} h @ {money(s.overtimeRate)}</p></td>
                <td className="px-4 py-3 text-sm">{money(s.bonus)}</td>
                <td className="px-4 py-3 text-sm text-red-400">{money(s.deduction)}</td>
                <td className="px-4 py-3 text-sm font-semibold text-green-400">{money(s.netPay)}</td>
                <td className="px-4 py-3 text-xs text-slate-400">{s.emailSentAt ? 'Yes' : '-'}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    <button onClick={() => openPayslip(s.id, false)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">View</button>
                    <button onClick={() => downloadBlob('/payroll/' + s.id + '/pdf', 'salary-slip-' + s.userName.replace(/\s+/g, '-') + '-' + s.month + '.pdf')} className="px-2 py-1 bg-slate-600 hover:bg-slate-500 rounded text-xs font-semibold">PDF</button>
                    <button onClick={() => setOvertime(s)} className="px-2 py-1 bg-orange-600 hover:bg-orange-500 rounded text-xs font-semibold">Overtime</button>
                    <button onClick={() => setBonus(s)} className="px-2 py-1 bg-yellow-600 hover:bg-yellow-500 rounded text-xs font-semibold">Bonus</button>
                    <button onClick={() => sendOne(s.id)} className="px-2 py-1 bg-purple-600 hover:bg-purple-500 rounded text-xs font-semibold">Email</button>
                    <button onClick={() => setEditSlip(s)} className="px-2 py-1 bg-teal-600 hover:bg-teal-500 rounded text-xs font-semibold">Edit</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PayslipEditor
        slip={editSlip}
        onClose={() => setEditSlip(null)}
        onSaved={() => { setEditSlip(null); setMsg('Salary slip updated'); loadSlips(); }}
      />

      <h3 className="text-lg font-semibold mb-1">Salary Structure</h3>
      <p className="text-xs text-slate-500 mb-3">Overtime rate 0 means the default overtime rate from Attendance &gt; Default Settings is used.</p>
      <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-700">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Base Salary</th>
              <th className="px-4 py-3">House Rent</th>
              <th className="px-4 py-3">Medical</th>
              <th className="px-4 py-3">Transport</th>
              <th className="px-4 py-3">Other</th>
              <th className="px-4 py-3">OT rate / hr</th>
              <th className="px-4 py-3">Save</th>
            </tr>
          </thead>
          <tbody>
            {structure.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-6 text-slate-400 text-center">No employees found.</td></tr>
            )}
            {structure.map((u) => {
              const e = edit[u.id] || {};
              return (
                <tr key={u.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-sm">{u.firstName} {u.lastName}<p className="text-xs text-slate-500">{u.designation ? u.designation.name : u.email}</p></td>
                  <td className="px-4 py-3"><input type="number" min={0} value={e.baseSalary ?? ''} onChange={(ev) => setField(u.id, 'baseSalary', ev.target.value)} className={inputCls} /></td>
                  <td className="px-4 py-3"><input type="number" min={0} value={e.houseRent ?? ''} onChange={(ev) => setField(u.id, 'houseRent', ev.target.value)} className={inputCls} /></td>
                  <td className="px-4 py-3"><input type="number" min={0} value={e.medical ?? ''} onChange={(ev) => setField(u.id, 'medical', ev.target.value)} className={inputCls} /></td>
                  <td className="px-4 py-3"><input type="number" min={0} value={e.transport ?? ''} onChange={(ev) => setField(u.id, 'transport', ev.target.value)} className={inputCls} /></td>
                  <td className="px-4 py-3"><input type="number" min={0} value={e.other ?? ''} onChange={(ev) => setField(u.id, 'other', ev.target.value)} className={inputCls} /></td>
                  <td className="px-4 py-3"><input type="number" min={0} step="0.01" value={e.overtimeRate ?? ''} onChange={(ev) => setField(u.id, 'overtimeRate', ev.target.value)} className={inputCls} /></td>
                  <td className="px-4 py-3"><button onClick={() => saveSalary(u.id)} className="px-3 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold">Save</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}