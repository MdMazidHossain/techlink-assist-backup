'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

export default function BillingPanel() {
  const [plans, setPlans] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [subscription, setSubscription] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [p, i, s] = await Promise.all([
        api('/billing/plans'),
        api('/billing/invoices'),
        api('/billing/subscription'),
      ]);
      setPlans(Array.isArray(p) ? p : []);
      setInvoices(Array.isArray(i) ? i : []);
      setSubscription(s);
    } catch (e) {
      setPlans([]); setInvoices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const requestPlan = async (plan: any) => {
    if (!confirm(`Request to switch to ${plan.name} (৳${plan.price}/month)? An invoice will be generated.`)) return;
    try {
      await api('/billing/invoices', {
        method: 'POST',
        body: JSON.stringify({
          amount: plan.price,
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          description: `Plan request: ${plan.name}`,
        }),
      });
      alert('✅ Plan requested! Invoice created. Please pay via bKash/Nagad and submit transaction ID.');
      fetchData();
    } catch (e) {
      alert('❌ Failed to request plan');
    }
  };

  if (loading) return <p className="text-slate-400">Loading...</p>;

  return (
    <div>
      {subscription && subscription.subscriptionPlan && (
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-6 mb-8">
          <h3 className="text-xl font-semibold mb-2">Current Subscription</h3>
          <p className="text-lg">Plan: <span className="font-bold">{subscription.subscriptionPlan.name}</span></p>
          <p className="text-blue-100">Expires: {subscription.subscriptionEndsAt ? new Date(subscription.subscriptionEndsAt).toLocaleDateString() : 'N/A'}</p>
        </div>
      )}

      <h3 className="text-xl font-semibold mb-4">Available Plans</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {plans.map((plan) => (
          <div key={plan.id} className={`bg-slate-800 border rounded-xl p-6 ${subscription && subscription.subscriptionPlanId === plan.id ? 'border-blue-500' : 'border-slate-700'}`}>
            {subscription && subscription.subscriptionPlanId === plan.id && (
              <span className="inline-block px-2 py-1 rounded text-xs font-semibold bg-blue-500/20 text-blue-400 mb-2">CURRENT</span>
            )}
            <h4 className="text-lg font-bold mb-2">{plan.name}</h4>
            <p className="text-3xl font-bold text-blue-400 mb-1">৳{plan.price}</p>
            <p className="text-sm text-slate-400 mb-4">/{String(plan.billingCycle).toLowerCase()}</p>
            <ul className="text-sm space-y-1 text-slate-300 mb-4">
              <li>✓ {plan.maxUsers} Users</li>
              <li>✓ {plan.maxAssets} Assets</li>
              <li>✓ {plan.maxDevices} Devices</li>
            </ul>
            {!(subscription && subscription.subscriptionPlanId === plan.id) && (
              <button onClick={() => requestPlan(plan)} className="w-full py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">
                📩 Request This Plan
              </button>
            )}
          </div>
        ))}
      </div>

      <h3 className="text-xl font-semibold mb-4">Invoices</h3>
      {invoices.length === 0 ? <p className="text-slate-400">No invoices yet.</p> : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3">Invoice #</th>
                <th className="px-6 py-3">Amount</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Due Date</th>
                <th className="px-6 py-3">Payment</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-t border-slate-700">
                  <td className="px-6 py-4 font-mono text-sm">{inv.invoiceNumber}</td>
                  <td className="px-6 py-4">৳{inv.amount}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                      inv.status === 'PAID' ? 'bg-green-500/20 text-green-400' :
                      inv.status === 'PENDING_VERIFICATION' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-yellow-500/20 text-yellow-400'
                    }`}>{inv.status}</span>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-400">{new Date(inv.dueDate).toLocaleDateString()}</td>
                  <td className="px-6 py-4 text-xs text-slate-500">
                    {inv.status === 'PENDING' && 'Pay via bKash/Nagad, then submit Transaction ID'}
                    {inv.status === 'PENDING_VERIFICATION' && 'Waiting for admin approval'}
                    {inv.status === 'PAID' && '✅ Payment received'}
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