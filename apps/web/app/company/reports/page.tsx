'use client';
import { useEffect, useState } from 'react';

export default function ReportsPage() {
  const [ticketStats, setTicketStats] = useState<any>(null);
  const [assetStats, setAssetStats] = useState<any>(null);
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };

    Promise.all([
      fetch('/api/reports/tickets', { headers }).then((r) => r.json()),
      fetch('/api/reports/assets', { headers }).then((r) => r.json()),
      fetch('/api/reports/technicians', { headers }).then((r) => r.json()),
    ]).then(([t, a, tech]) => {
      setTicketStats(t);
      setAssetStats(a);
      setTechnicians(tech);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const exportCSV = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch('/api/reports/export/csv', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ticket-report.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } else {
      alert('Failed to export CSV');
    }
  };

  if (loading) return <div className="p-8 text-slate-400">Loading reports...</div>;

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-bold">Reports & Analytics</h2>
        <button onClick={exportCSV} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">
          📥 Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-400 text-sm">Total Tickets</p>
          <p className="text-3xl font-bold mt-2">{ticketStats?.total || 0}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-400 text-sm">Open</p>
          <p className="text-3xl font-bold mt-2 text-blue-400">{ticketStats?.open || 0}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-400 text-sm">In Progress</p>
          <p className="text-3xl font-bold mt-2 text-yellow-400">{ticketStats?.inProgress || 0}</p>
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <p className="text-slate-400 text-sm">Resolved</p>
          <p className="text-3xl font-bold mt-2 text-green-400">{ticketStats?.resolved || 0}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <h3 className="text-xl font-semibold mb-4">Ticket by Priority</h3>
          {ticketStats?.priorityCounts?.map((p: any) => (
            <div key={p.priority} className="flex justify-between py-2 border-b border-slate-700">
              <span>{p.priority}</span>
              <span className="font-semibold">{p._count}</span>
            </div>
          ))}
        </div>
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
          <h3 className="text-xl font-semibold mb-4">Assets by Type</h3>
          {assetStats?.typeCounts?.map((a: any) => (
            <div key={a.type} className="flex justify-between py-2 border-b border-slate-700">
              <span>{a.type}</span>
              <span className="font-semibold">{a._count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
        <h3 className="text-xl font-semibold mb-4">Technician Performance</h3>
        {technicians.length === 0 ? <p className="text-slate-400">No technicians found.</p> : (
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Email</th>
                <th className="px-4 py-2">Assigned</th>
                <th className="px-4 py-2">Resolved</th>
              </tr>
            </thead>
            <tbody>
              {technicians.map((t: any) => (
                <tr key={t.id} className="border-t border-slate-700">
                  <td className="px-4 py-2">{t.name}</td>
                  <td className="px-4 py-2">{t.email}</td>
                  <td className="px-4 py-2">{t.assignedTickets}</td>
                  <td className="px-4 py-2 text-green-400">{t.resolvedTickets}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
