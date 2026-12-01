'use client';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { startImpersonation } from '../../../lib/impersonate';
import { OFFICE_MODULES, ISP_MODULES, MODULE_LABELS } from '../../../lib/modules';

const TAKA = '\u09F3';
const DAY_MS = 24 * 60 * 60 * 1000;
const INPUT = 'px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg';

const TABS = [
  { key: 'tracker', label: 'Subscription Tracker' },
  { key: 'invoices', label: 'Invoices' },
  { key: 'payments', label: 'Payment History' },
  { key: 'features', label: 'Feature Toggle' },
];

const INV_FILTERS = ['ALL', 'PENDING', 'OVERDUE', 'PENDING_VERIFICATION', 'PAID', 'CANCELLED'];

function fmtDate(v: any) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime()) ? '-' : d.toLocaleDateString();
}

function money(v: any) {
  return TAKA + Number(v || 0).toLocaleString();
}

function stateCls(s: string) {
  if (s === 'ACTIVE') return 'bg-green-500/20 text-green-400';
  if (s === 'EXPIRED') return 'bg-orange-500/20 text-orange-400';
  return 'bg-red-500/20 text-red-400';
}

function invCls(s: string) {
  if (s === 'PAID') return 'bg-green-500/20 text-green-400';
  if (s === 'PENDING') return 'bg-yellow-500/20 text-yellow-400';
  if (s === 'PENDING_VERIFICATION') return 'bg-blue-500/20 text-blue-400';
  if (s === 'OVERDUE') return 'bg-red-500/20 text-red-400';
  return 'bg-slate-500/20 text-slate-400';
}

function timeLeft(t: any) {
  if (!t.subscriptionEndsAt) return 'No end date';
  if (t.state === 'EXPIRED') {
    const n = Math.abs(t.daysLeft || 0);
    return n === 0 ? 'Expired today' : 'Expired ' + n + ' day(s) ago';
  }
  return t.daysLeft + ' day(s)';
}

function Box({ label, value, cls }: { label: string; value: any; cls?: string }) {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={'text-2xl font-bold mt-1 ' + (cls || '')}>{value}</p>
    </div>
  );
}

export default function SubscriptionsPage() {
  const [tab, setTab] = useState('tracker');
  const [data, setData] = useState<any>(null);
  const [inv, setInv] = useState<any>(null);
  const [invFilter, setInvFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState('');
  const [featureTenantId, setFeatureTenantId] = useState('');

  const loadTracker = async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      setData(await apiRequest('/superadmin/subscriptions'));
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load subscriptions');
    } finally {
      setLoading(false);
    }
  };

  const loadInvoices = async (status: string) => {
    try {
      const qs = status && status !== 'ALL' ? '?status=' + status + '&limit=300' : '?limit=300';
      setInv(await apiRequest('/superadmin/invoices' + qs));
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load invoices');
    }
  };

  useEffect(() => { loadTracker(); }, []);

  useEffect(() => {
    setInv(null);
    if (tab === 'invoices') loadInvoices(invFilter);
    if (tab === 'payments') loadInvoices('PAID');
  }, [tab, invFilter]);

  const tenants: any[] = data && data.tenants ? data.tenants : [];
  const summary = data && data.summary ? data.summary : {};
  const featureTenant = tenants.find((t) => t.id === featureTenantId);

  const toggleSuspend = async (t: any) => {
    setError('');
    setMsg('');
    const suspend = !t.isSuspended;
    const ok = confirm(
      suspend
        ? 'Suspend "' + t.name + '"?\n\nNone of its users will be able to log in.'
        : 'Activate "' + t.name + '"?',
    );
    if (!ok) return;
    setBusyId(t.id);
    try {
      await apiRequest('/superadmin/tenants/' + t.id + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ status: suspend ? 'SUSPENDED' : 'ACTIVE' }),
      });
      setMsg('"' + t.name + '" is now ' + (suspend ? 'suspended' : 'active'));
      await loadTracker();
    } catch (e: any) {
      setError(e.message || 'Failed to change status');
    }
    setBusyId('');
  };

  const extend30 = async (t: any) => {
    setError('');
    setMsg('');
    if (!confirm('Extend the subscription of "' + t.name + '" by 30 days?')) return;
    const cur = t.subscriptionEndsAt ? new Date(t.subscriptionEndsAt).getTime() : 0;
    const base = cur > Date.now() ? cur : Date.now();
    setBusyId(t.id);
    try {
      await apiRequest('/superadmin/tenants/' + t.id, {
        method: 'PATCH',
        body: JSON.stringify({ subscriptionEndsAt: new Date(base + 30 * DAY_MS).toISOString() }),
      });
      setMsg('Subscription of "' + t.name + '" extended by 30 days');
      await loadTracker();
    } catch (e: any) {
      setError(e.message || 'Failed to extend');
    }
    setBusyId('');
  };

  const loginAs = async (t: any) => {
    setError('');
    setMsg('');
    if (!confirm('Log in as the Company Admin of "' + t.name + '"?\n\nThis action is recorded in the Audit Log.')) return;
    try {
      await startImpersonation(t.id);
    } catch (e: any) {
      setError(e.message || 'Failed to log in as admin');
    }
  };

  const runBilling = async () => {
    setError('');
    setMsg('');
    setBusyId('billing');
    try {
      const r = await apiRequest('/superadmin/invoices/generate', { method: 'POST', body: JSON.stringify({}) });
      if (r && r.skipped) setMsg('Billing job is already running. Try again in a minute.');
      else if (r && r.error) setError(r.error);
      else setMsg('Done: ' + r.invoicesCreated + ' invoice(s) created, ' + r.markedOverdue + ' marked overdue, ' + r.alertsSent + ' expiry alert(s) sent');
      await loadTracker();
      if (tab === 'invoices') loadInvoices(invFilter);
    } catch (e: any) {
      setError(e.message || 'Billing job failed');
    }
    setBusyId('');
  };

  const toggleModule = async (mod: string) => {
    if (!featureTenant) return;
    setError('');
    setMsg('');
    const cur: string[] = featureTenant.modules || [];
    const isOn = cur.indexOf(mod) !== -1;
    const next = isOn ? cur.filter((m) => m !== mod) : [...cur, mod];
    setBusyId(featureTenant.id);
    try {
      await apiRequest('/superadmin/tenants/' + featureTenant.id + '/features', {
        method: 'PATCH',
        body: JSON.stringify({ enabledModules: next }),
      });
      setMsg((MODULE_LABELS[mod] || mod) + (isOn ? ' disabled' : ' enabled') + ' for ' + featureTenant.name);
      await loadTracker();
    } catch (e: any) {
      setError(e.message || 'Failed to update features');
    }
    setBusyId('');
  };

  const tabCls = (k: string) =>
    'px-4 py-2 rounded-lg text-sm font-semibold ' + (tab === k ? 'bg-yellow-600' : 'bg-slate-800 border border-slate-700 hover:bg-slate-700');

  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">Subscriptions &amp; Billing</h2>
          <p className="text-slate-400 text-sm mt-1">Track every company, invoices, payments and features</p>
        </div>
        <button onClick={runBilling} disabled={busyId === 'billing'} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold disabled:opacity-50">
          {busyId === 'billing' ? 'Running...' : 'Run billing now'}
        </button>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      {summary.expiringSoon > 0 && (
        <div className="bg-yellow-500/10 border border-yellow-500/50 text-yellow-300 p-3 rounded-lg mb-4 text-sm">
          {summary.expiringSoon} company subscription(s) will expire within 3 days.
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map((x) => (
          <button key={x.key} onClick={() => setTab(x.key)} className={tabCls(x.key)}>{x.label}</button>
        ))}
      </div>

      {/* ---------------- Tracker ---------------- */}
      {tab === 'tracker' && (
        <div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
            <Box label="Companies" value={summary.total || 0} />
            <Box label="Active" value={summary.active || 0} cls="text-green-400" />
            <Box label="Expiring in 3 days" value={summary.expiringSoon || 0} cls="text-yellow-400" />
            <Box label="Expired" value={summary.expired || 0} cls="text-orange-400" />
            <Box label="Suspended" value={summary.suspended || 0} cls="text-red-400" />
          </div>

          {loading ? <p className="text-slate-400">Loading...</p> : tenants.length === 0 ? <p className="text-slate-400">No companies yet.</p> : (
            <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-700">
                  <tr>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Ends On</th>
                    <th className="px-4 py-3">Time Left</th>
                    <th className="px-4 py-3">Total Paid</th>
                    <th className="px-4 py-3">Open Invoices</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tenants.map((t) => (
                    <tr key={t.id} className="border-t border-slate-700">
                      <td className="px-4 py-3">
                        <p className="font-semibold">{t.name}</p>
                        <p className="text-xs text-slate-500 font-mono">{t.subdomain}</p>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {t.planName ? t.planName : 'None'}
                        {t.planPrice ? <span className="block text-xs text-slate-400">{money(t.planPrice)}/{String(t.billingCycle || '').toLowerCase()}</span> : null}
                      </td>
                      <td className="px-4 py-3">
                        <span className={'px-2 py-1 rounded text-xs font-semibold ' + stateCls(t.state)}>{t.state}</span>
                        {t.status === 'TRIAL' && <span className="ml-2 text-xs text-slate-400">Trial</span>}
                      </td>
                      <td className="px-4 py-3 text-sm">{fmtDate(t.subscriptionEndsAt)}</td>
                      <td className={'px-4 py-3 text-sm ' + (t.expiringSoon ? 'text-yellow-400 font-semibold' : '')}>{timeLeft(t)}</td>
                      <td className="px-4 py-3 text-sm">
                        {money(t.totalPaid)}
                        {t.lastPaidAt ? <span className="block text-xs text-slate-500">last: {fmtDate(t.lastPaidAt)}</span> : null}
                      </td>
                      <td className="px-4 py-3 text-sm">{t.openInvoices}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button onClick={() => loginAs(t)} disabled={t.isSuspended} className="px-3 py-1 rounded text-xs font-semibold bg-yellow-600 hover:bg-yellow-500 disabled:opacity-40">Login as Admin</button>
                          <button onClick={() => extend30(t)} disabled={busyId === t.id} className="px-3 py-1 rounded text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:opacity-50">+30 days</button>
                          <button onClick={() => toggleSuspend(t)} disabled={busyId === t.id} className={'px-3 py-1 rounded text-xs font-semibold disabled:opacity-50 ' + (t.isSuspended ? 'bg-green-600 hover:bg-green-500' : 'bg-orange-600 hover:bg-orange-500')}>
                            {t.isSuspended ? 'Activate' : 'Suspend'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ---------------- Invoices / Payments ---------------- */}
      {(tab === 'invoices' || tab === 'payments') && (
        <div>
          {tab === 'invoices' && (
            <div className="flex flex-wrap gap-3 items-center mb-4">
              <select value={invFilter} onChange={(e) => setInvFilter(e.target.value)} className={INPUT}>
                {INV_FILTERS.map((f) => (
                  <option key={f} value={f}>{f === 'ALL' ? 'All statuses' : f}</option>
                ))}
              </select>
            </div>
          )}

          {inv && (
            <p className="text-sm text-slate-400 mb-3">
              {inv.count} record(s) | Total: <span className="text-white font-semibold">{money(inv.totalAmount)}</span>
            </p>
          )}

          {!inv ? <p className="text-slate-400">Loading...</p> : inv.items.length === 0 ? <p className="text-slate-400">Nothing found.</p> : (
            <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-700">
                  <tr>
                    <th className="px-4 py-3">{tab === 'payments' ? 'Paid On' : 'Created'}</th>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Due</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Transaction</th>
                  </tr>
                </thead>
                <tbody>
                  {inv.items.map((i: any) => (
                    <tr key={i.id} className="border-t border-slate-700">
                      <td className="px-4 py-3 text-sm">{fmtDate(tab === 'payments' ? i.paidAt : i.createdAt)}</td>
                      <td className="px-4 py-3 text-sm">{i.tenant ? i.tenant.name : '-'}</td>
                      <td className="px-4 py-3 text-sm font-mono">{i.invoiceNumber}</td>
                      <td className="px-4 py-3 text-sm">{money(i.amount)}</td>
                      <td className="px-4 py-3"><span className={'px-2 py-1 rounded text-xs font-semibold ' + invCls(i.status)}>{i.status}</span></td>
                      <td className="px-4 py-3 text-sm">{fmtDate(i.dueDate)}</td>
                      <td className="px-4 py-3 text-sm">{i.paymentMethod || '-'}</td>
                      <td className="px-4 py-3 text-sm font-mono">{i.transactionId || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ---------------- Feature toggle ---------------- */}
      {tab === 'features' && (
        <div className="max-w-3xl">
          <p className="text-sm text-slate-400 mb-3">Choose a company, then switch single modules on or off. Changes are saved at once and written to the Audit Log.</p>
          <select value={featureTenantId} onChange={(e) => setFeatureTenantId(e.target.value)} className={INPUT + ' w-full mb-4'}>
            <option value="">-- Select company --</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>{t.name} ({t.subdomain})</option>
            ))}
          </select>

          {featureTenant && (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 space-y-6">
              {[
                { title: 'Office modules', list: OFFICE_MODULES },
                { title: 'ISP & Network modules', list: ISP_MODULES },
              ].map((g) => (
                <div key={g.title}>
                  <p className="text-sm font-semibold mb-2">{g.title}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {g.list.map((m) => {
                      const on = (featureTenant.modules || []).indexOf(m) !== -1;
                      return (
                        <button
                          key={m}
                          onClick={() => toggleModule(m)}
                          disabled={busyId === featureTenant.id}
                          className="flex justify-between items-center px-4 py-2 bg-slate-900 border border-slate-700 hover:border-slate-500 rounded-lg text-sm disabled:opacity-50"
                        >
                          <span>{MODULE_LABELS[m] || m}</span>
                          <span className={'font-semibold ' + (on ? 'text-green-400' : 'text-red-400')}>{on ? 'Enabled' : 'Disabled'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}