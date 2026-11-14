'use client';
import { useEffect, useState } from 'react';

export default function ServiceRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRequests = async () => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    try {
      const res = await fetch('/api/service-catalog/requests', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setRequests(Array.isArray(data) ? data : []);
    } catch { setRequests([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchRequests(); }, []);

  const approve = async (id: string) => {
    const token = localStorage.getItem('token');
    await fetch(`/api/service-catalog/requests/${id}/approve`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    fetchRequests();
  };

  const reject = async (id: string) => {
    const reason = prompt('Rejection reason:');
    if (!reason) return;
    const token = localStorage.getItem('token');
    await fetch(`/api/service-catalog/requests/${id}/reject`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ reason }),
    });
    fetchRequests();
  };

  const updateStatus = async (id: string, status: string) => {
    const token = localStorage.getItem('token');
    await fetch(`/api/service-catalog/requests/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    fetchRequests();
  };

  const getStatusStyle = (s: string) => {
    if (s === 'PENDING') return 'bg-yellow-500/20 text-yellow-400';
    if (s === 'APPROVED') return 'bg-green-500/20 text-green-400';
    if (s === 'REJECTED') return 'bg-red-500/20 text-red-400';
    if (s === 'IN_PROGRESS') return 'bg-blue-500/20 text-blue-400';
    if (s === 'COMPLETED') return 'bg-green-500/20 text-green-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold mb-6">Service Requests</h2>
      {loading ? <p className="text-slate-400">Loading...</p> : requests.length === 0 ? (
        <p className="text-slate-400">No requests yet.</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Requested By</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Related Ticket</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} className="border-t border-slate-700">
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{r.catalog?.icon}</span>
                      <div>
                        <p className="font-medium">{r.catalog?.name}</p>
                        <p className="text-xs text-slate-500">{r.catalog?.category}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-sm">{r.requestedByEmail}</td>
                  <td className="px-4 py-4 text-sm text-slate-400">{r.reason || '-'}</td>
                  <td className="px-4 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusStyle(r.status)}`}>{r.status}</span>
                  </td>
                  <td className="px-4 py-4 text-sm">
                    <a href="/company/tickets" className="text-blue-400 hover:text-blue-300">🎫 View Ticket</a>
                  </td>
                  <td className="px-4 py-4">
                    {r.status === 'PENDING' && (
                      <div className="flex gap-2">
                        <button onClick={() => approve(r.id)} className="px-3 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold">✅ Approve</button>
                        <button onClick={() => reject(r.id)} className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">❌ Reject</button>
                      </div>
                    )}
                    {r.status === 'APPROVED' && (
                      <button onClick={() => updateStatus(r.id, 'IN_PROGRESS')} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">▶ Start</button>
                    )}
                    {r.status === 'IN_PROGRESS' && (
                      <button onClick={() => updateStatus(r.id, 'COMPLETED')} className="px-3 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold">✅ Complete</button>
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
