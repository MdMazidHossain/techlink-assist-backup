'use client';
import { useEffect, useState } from 'react';
import { api, currentMonthString } from '../../../../components/hrApi';

const METHODS = ['CASH', 'BKASH', 'NAGAD', 'BANK'];
const STATUS_CLS: Record<string, string> = {
  PAID: 'bg-green-500/20 text-green-400',
  UNPAID: 'bg-yellow-500/20 text-yellow-400',
  OVERDUE: 'bg-red-500/20 text-red-400',
};
const INPUT = 'px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white';

function fmtDate(v: any) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime()) ? '-' : d.toLocaleDateString();
}

export default function IspBillingPage() {
  const [month, setMonth] = useState(currentMonthString());
  const [statusFilter, setStatusFilter] = useState('');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [methods, setMethods] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const q = '?month=' + month + (statusFilter ? '&status=' + statusFilter : '');
        const [inv, sum] = await Promise.all([api('/isp/billing/invoices' + q), api('/isp/billing/summary?month=' + month)]);
        if (cancelled) return;
        setInvoices(Array.isArray(inv) ? inv : []);
        setSummary(sum);
        setError('');
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Failed to load billing');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [month, statusFilter, reload]);

  const generate = async () => {
    setError(''); setOk(''); setBusy('generate');
    try {
      const r = await api('/isp/billing/generate', { method: 'POST', body: JSON.stringify({ month }) });
      setOk('Bills for ' + r.month + ': ' + r.created + ' created, ' + r.skipped + ' already existed');
      setReload(reload + 1);
    } catch (e: any) { setError(e.message || 'Failed to generate bills'); } finally { setBusy(''); }
  };

  const suspendOverdue = async () => {
    if (!confirm('Suspend every ACTIVE subscriber who has an overdue bill?')) return;
    setError(''); setOk(''); setBusy('suspend');
    try {
      const r = await api('/isp/billing/suspend-overdue', { method: 'POST' });
      setOk(r.suspended + ' subscriber(s) suspended');
      setReload(reload + 1);
    } catch (e: any) { setError(e.message || 'Failed'); } finally { setBusy(''); }
  };

  const pay = async (inv: any) => {
    const method = methods[inv.id] || 'CASH';
    setError(''); setOk(''); setBusy(inv.id);
    try {
      await api('/isp/billing/invoices/' + inv.id + '/pay', { method: 'PATCH', body: JSON.stringify({ paymentMethod: method }) });
      setOk('Payment received from ' + (inv.subscriber ? inv.subscriber.name : 'subscriber') + '. The subscriber is ACTIVE.');
      setReload(reload + 1);
    } catch (e: any) { setError(e.message || 'Failed to record payment'); } finally { setBusy(''); }
  };

  return (
    <div className="p-4 md:p-8 text-white">
      <h2 className="text-2xl md:text-3xl font-bold mb-6">ISP Billing</h2>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={INPUT} />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={INPUT}>
          <option value="">All bills</option>
          <option value="UNPAID">Unpaid</option>
          <option value="OVERDUE">Overdue</option>
          <option value="PAID">Paid</option>
        </select>
        <div className="flex gap-2 ml-auto">
          <button onClick={generate} disabled={busy !== ''} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold disabled:opacity-50">{busy === 'generate' ? 'Working...' : 'Generate Bills'}</button>
          <button onClick={suspendOverdue} disabled={busy !== ''} className="px-4 py-2 bg-orange-600 hover:bg-orange-500 rounded-lg text-sm font-semibold disabled:opacity-50">{busy === 'suspend' ? 'Working...' : 'Suspend Overdue'}</button>
        </div>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {ok && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{ok}</div>}

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4"><p className="text-xs text-slate-400">Billed ({summary.billedCount})</p><p className="text-2xl font-bold">{summary.billed}</p></div>
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4"><p className="text-xs text-slate-400">Collected ({summary.collectedCount})</p><p className="text-2xl font-bold text-green-400">{summary.collected}</p></div>
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4"><p className="text-xs text-slate-400">Due ({summary.dueCount})</p><p className="text-2xl font-bold text-yellow-400">{summary.due}</p></div>
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4"><p className="text-xs text-slate-400">Overdue bills</p><p className="text-2xl font-bold text-red-400">{summary.overdueCount}</p></div>
        </div>
      )}

      {loading ? <p className="text-slate-400">Loading...</p> : invoices.length === 0 ? (
        <p className="text-slate-400">No bills for this month. Press "Generate Bills" to create them for all ACTIVE subscribers.</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3">Subscriber</th>
                <th className="px-4 py-3">Zone</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Collect payment</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-t border-slate-700">
                  <td className="px-4 py-3 text-sm">{inv.subscriber ? inv.subscriber.name : '-'}<p className="text-xs text-slate-500">{inv.subscriber ? (inv.subscriber.pppoeUsername || inv.subscriber.phone) : ''}</p></td>
                  <td className="px-4 py-3 text-sm">{inv.subscriber && inv.subscriber.zone ? inv.subscriber.zone : '-'}</td>
                  <td className="px-4 py-3 text-sm font-semibold">{inv.amount}</td>
                  <td className="px-4 py-3"><span className={'px-2 py-1 rounded text-xs font-semibold ' + (STATUS_CLS[inv.status] || '')}>{inv.status}</span></td>
                  <td className="px-4 py-3 text-sm">{inv.status === 'PAID' ? fmtDate(inv.paidAt) + ' (' + inv.paymentMethod + ')' : '-'}</td>
                  <td className="px-4 py-3">
                    {inv.status === 'PAID' ? <span className="text-xs text-slate-500">Done</span> : (
                      <div className="flex gap-2">
                        <select value={methods[inv.id] || 'CASH'} onChange={(e) => setMethods({ ...methods, [inv.id]: e.target.value })} className={INPUT + ' py-1'}>
                          {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                        <button onClick={() => pay(inv)} disabled={busy !== ''} className="px-3 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold disabled:opacity-50">{busy === inv.id ? '...' : 'Mark as Paid'}</button>
                      </div>
                    )}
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
