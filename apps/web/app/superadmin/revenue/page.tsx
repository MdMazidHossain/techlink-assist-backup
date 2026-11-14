'use client';
import { useEffect, useState } from 'react';

export default function RevenuePage() {
  const [stats, setStats] = useState({ mrr: 0, arr: 0, totalRevenue: 0, paidInvoices: 0, pendingInvoices: 0 });

  useEffect(() => {
    const token = localStorage.getItem('token');
    fetch('/api/superadmin/revenue', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json()).then(setStats).catch(() => {});
  }, []);

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold mb-6">Revenue Overview</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-400 text-sm">Monthly Recurring Revenue (MRR)</p>
          <p className="text-3xl font-bold mt-2 text-green-400">৳{stats.mrr}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-400 text-sm">Annual Recurring Revenue (ARR)</p>
          <p className="text-3xl font-bold mt-2 text-green-400">৳{stats.arr}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-400 text-sm">Total Revenue Collected</p>
          <p className="text-3xl font-bold mt-2 text-blue-400">৳{stats.totalRevenue}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-400 text-sm">Paid / Pending Invoices</p>
          <p className="text-3xl font-bold mt-2">{stats.paidInvoices} / {stats.pendingInvoices}</p>
        </div>
      </div>
    </div>
  );
}
