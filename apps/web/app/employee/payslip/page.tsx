'use client';
import { useEffect, useState } from 'react';
import { api, hasPermission, openPayslip, downloadBlob } from '../../../components/hrApi';
import PayrollManager from '../../../components/PayrollManager';

const money = (n: any) => Number(n || 0).toFixed(2);

export default function EmployeePayslipPage() {
  const [slips, setSlips] = useState<any[]>([]);
  const [perms, setPerms] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [s, p] = await Promise.all([api('/payroll/my'), api('/users/me/permissions')]);
        setSlips(Array.isArray(s) ? s : []);
        setPerms(p.permissions);
      } catch (e: any) {
        setErr(e.message || 'Failed to load');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">My Payslips</h2>
        <p className="text-slate-400 text-sm mt-1">View or download your monthly salary slips</p>
      </div>

      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}

      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : slips.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-300">No salary slips yet. They appear here after your Company Admin generates payroll.</p>
        </div>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto mb-10">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3">Base</th>
                <th className="px-4 py-3">Allowances</th>
                <th className="px-4 py-3">Bonus</th>
                <th className="px-4 py-3">Deduction</th>
                <th className="px-4 py-3">Net Pay</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {slips.map((s) => (
                <tr key={s.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-sm">{s.month}</td>
                  <td className="px-4 py-3 text-sm">{money(s.baseSalary)}</td>
                  <td className="px-4 py-3 text-sm">{money(s.totalAllowances)}</td>
                  <td className="px-4 py-3 text-sm">{money(s.bonus)}</td>
                  <td className="px-4 py-3 text-sm text-red-400">{money(s.deduction)}</td>
                  <td className="px-4 py-3 text-sm font-semibold text-green-400">{money(s.netPay)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button onClick={() => openPayslip(s.id, false)} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">View</button>
                      <button onClick={() => downloadBlob('/payroll/' + s.id + '/pdf', 'salary-slip-' + s.month + '.pdf')} className="px-3 py-1 bg-slate-600 hover:bg-slate-500 rounded text-xs font-semibold">Download PDF</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasPermission(perms, 'MANAGE_PAYROLL') && (
        <div>
          <h3 className="text-xl font-bold mb-3">Payroll Management</h3>
          <PayrollManager />
        </div>
      )}
    </div>
  );
}