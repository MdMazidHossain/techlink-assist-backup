'use client';
import { useEffect, useState } from 'react';

export default function MyRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    fetch('/api/service-catalog/requests', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => setRequests(Array.isArray(d) ? d : []))
      .catch(() => setRequests([]))
      .finally(() => setLoading(false));
  }, []);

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
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-3xl font-bold">My Service Requests</h2>
          <p className="text-slate-400 text-sm mt-1">Each request automatically creates an IT ticket</p>
        </div>
        <a href="/employee/services" className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">+ New Request</a>
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : requests.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400 mb-2">No requests yet.</p>
          <a href="/employee/services" className="text-blue-400 hover:text-blue-300 text-sm">Browse IT Services →</a>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <div key={r.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{r.catalog?.icon}</span>
                  <div>
                    <h3 className="font-semibold">{r.catalog?.name}</h3>
                    <p className="text-xs text-slate-400">{r.catalog?.category}</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded text-xs font-semibold ${getStatusStyle(r.status)}`}>{r.status}</span>
              </div>
              <p className="text-sm text-slate-400 mb-2">Reason: {r.reason || 'N/A'}</p>
              {r.notes && <p className="text-xs text-slate-500 mb-2">Notes: {r.notes}</p>}
              {r.rejectionReason && <p className="text-xs text-red-400 mb-2">❌ Rejected: {r.rejectionReason}</p>}
              <div className="flex justify-between items-center text-xs text-slate-500 pt-2 border-t border-slate-700">
                <span>Requested: {new Date(r.createdAt).toLocaleDateString()}</span>
                <a href="/employee/tickets" className="text-blue-400 hover:text-blue-300">View Related Ticket →</a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
