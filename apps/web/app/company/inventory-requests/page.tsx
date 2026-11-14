'use client';
import { useEffect, useState } from 'react';

export default function InventoryRequestsPage() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('PENDING');
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState('');

  const getToken = () => localStorage.getItem('token');

  const fetchRequests = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    try {
      const res = await fetch('/api/inventory-requests', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setRequests(Array.isArray(data) ? data : []);
    } catch { setRequests([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchRequests(); }, []);

  const approve = async (id: string) => {
    setProcessing(id);
    setError('');
    const token = getToken();
    
    try {
      const res = await fetch(`/api/inventory-requests/${id}/approve`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      
      const data = await res.json();
      
      if (res.ok) {
        alert('✅ Approved! Stock updated.');
        fetchRequests();
      } else {
        setError(`❌ ${data.message || 'Failed to approve'}`);
        alert(`❌ ${data.message || 'Failed'}`);
      }
    } catch (err: any) {
      setError(`❌ ${err.message}`);
      alert('❌ Network error');
    } finally {
      setProcessing(null);
    }
  };

  const reject = async (id: string) => {
    const reason = prompt('Rejection reason:');
    if (!reason) return;
    
    setProcessing(id);
    setError('');
    const token = getToken();
    
    try {
      const res = await fetch(`/api/inventory-requests/${id}/reject`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason }),
      });
      
      const data = await res.json();
      
      if (res.ok) {
        alert('✅ Rejected');
        fetchRequests();
      } else {
        setError(`❌ ${data.message || 'Failed to reject'}`);
        alert(`❌ ${data.message || 'Failed'}`);
      }
    } catch (err: any) {
      setError(`❌ ${err.message}`);
      alert('❌ Network error');
    } finally {
      setProcessing(null);
    }
  };

  const getStatusBadge = (status: string) => {
    if (status === 'PENDING') return 'bg-yellow-500/20 text-yellow-400';
    if (status === 'APPROVED') return 'bg-green-500/20 text-green-400';
    if (status === 'REJECTED') return 'bg-red-500/20 text-red-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  const filtered = tab === 'ALL' ? requests : requests.filter((r: any) => r.status === tab);
  const pendingCount = requests.filter((r: any) => r.status === 'PENDING').length;

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">📦 Inventory Requests</h2>
          <p className="text-slate-400 text-sm mt-1">Approve or reject employee requests</p>
        </div>
        {pendingCount > 0 && (
          <span className="bg-yellow-500/20 text-yellow-400 px-3 py-1 rounded-lg font-semibold text-sm">
            🔔 {pendingCount} Pending
          </span>
        )}
      </div>

      {error && (
        <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">
          {error}
        </div>
      )}

      <div className="flex gap-2 mb-6">
        {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map((f) => (
          <button
            key={f}
            onClick={() => setTab(f)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${tab === f ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}
          >
            {f} ({f === 'ALL' ? requests.length : requests.filter((r: any) => r.status === f).length})
          </button>
        ))}
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : filtered.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400">No requests in this category.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req: any) => (
            <div key={req.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <h3 className="font-semibold">{req.item?.name || req.customItemName}</h3>
                  <p className="text-xs text-slate-500">
                    By: {req.userEmail} • Qty: {req.quantity} • {new Date(req.createdAt).toLocaleString()}
                  </p>
                  {req.item && (
                    <p className="text-xs text-blue-400 mt-1">
                      Current Stock: {req.item.quantity} units
                    </p>
                  )}
                </div>
                <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusBadge(req.status)}`}>{req.status}</span>
              </div>
              <p className="text-sm text-slate-400 mb-3">Reason: {req.reason}</p>
              {req.status === 'PENDING' && (
                <div className="flex gap-2">
                  <button 
                    onClick={() => approve(req.id)} 
                    disabled={processing === req.id}
                    className="px-4 py-1 bg-green-600 hover:bg-green-500 rounded text-sm font-semibold disabled:opacity-50"
                  >
                    {processing === req.id ? 'Processing...' : '✅ Approve'}
                  </button>
                  <button 
                    onClick={() => reject(req.id)} 
                    disabled={processing === req.id}
                    className="px-4 py-1 bg-red-600 hover:bg-red-500 rounded text-sm font-semibold disabled:opacity-50"
                  >
                    {processing === req.id ? 'Processing...' : '❌ Reject'}
                  </button>
                </div>
              )}
              {req.rejectionReason && <p className="text-xs text-red-400 mt-2">Rejected: {req.rejectionReason}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
