'use client';
import { useEffect, useState } from 'react';

export default function EmployeeInventory() {
  const [items, setItems] = useState<any[]>([]);
  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'items' | 'requests'>('items');
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [search, setSearch] = useState('');
  const [formData, setFormData] = useState({ quantity: 1, reason: '' });
  const [customForm, setCustomForm] = useState({ customItemName: '', quantity: 1, reason: '' });

  const getToken = () => localStorage.getItem('token');

  const fetchData = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [iRes, rRes] = await Promise.all([
        fetch('/api/inventory', { headers }).then(r => r.json()),
        fetch('/api/inventory-requests', { headers }).then(r => r.json()),
      ]);
      setItems(Array.isArray(iRes) ? iRes : []);
      setMyRequests(Array.isArray(rRes) ? rRes : []);
    } catch { setItems([]); setMyRequests([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const submitRequest = async () => {
    if (!formData.reason.trim()) { alert('Please enter reason'); return; }
    setRequesting(true);
    const token = getToken();
    try {
      const res = await fetch('/api/inventory-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          itemId: selectedItem.id,
          quantity: formData.quantity,
          reason: formData.reason,
        }),
      });
      if (res.ok) {
        alert('✅ Request submitted! Admin will review.');
        setSelectedItem(null);
        setFormData({ quantity: 1, reason: '' });
        fetchData();
        setTab('requests');
      } else {
        const err = await res.json();
        alert(err.message || 'Failed');
      }
    } finally { setRequesting(false); }
  };

  const submitCustomRequest = async () => {
    if (!customForm.customItemName.trim() || !customForm.reason.trim()) {
      alert('Please fill all fields');
      return;
    }
    setRequesting(true);
    const token = getToken();
    try {
      const res = await fetch('/api/inventory-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          customItemName: customForm.customItemName,
          quantity: customForm.quantity,
          reason: customForm.reason,
        }),
      });
      if (res.ok) {
        alert('✅ Custom request submitted! Admin will review.');
        setShowCustomForm(false);
        setCustomForm({ customItemName: '', quantity: 1, reason: '' });
        fetchData();
        setTab('requests');
      } else {
        const err = await res.json();
        alert(err.message || 'Failed');
      }
    } finally { setRequesting(false); }
  };

  const filtered = items.filter((item: any) => item.name.toLowerCase().includes(search.toLowerCase()));

  const getStockBadge = (item: any) => {
    if (item.quantity === 0) return { label: 'Out of Stock', color: 'bg-red-500/20 text-red-400' };
    if (item.quantity <= item.minStock) return { label: 'Low Stock', color: 'bg-yellow-500/20 text-yellow-400' };
    return { label: 'In Stock', color: 'bg-green-500/20 text-green-400' };
  };

  const getStatusBadge = (status: string) => {
    if (status === 'PENDING') return 'bg-yellow-500/20 text-yellow-400';
    if (status === 'APPROVED') return 'bg-green-500/20 text-green-400';
    if (status === 'REJECTED') return 'bg-red-500/20 text-red-400';
    if (status === 'FULFILLED') return 'bg-blue-500/20 text-blue-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">📦 Inventory</h2>
        <p className="text-slate-400 text-sm mt-1">Request items or track your requests</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-slate-700">
        <button onClick={() => setTab('items')} className={`px-4 py-2 font-semibold ${tab === 'items' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400'}`}>
          🛒 Browse Items ({items.length})
        </button>
        <button onClick={() => setTab('requests')} className={`px-4 py-2 font-semibold ${tab === 'requests' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-slate-400'}`}>
          📋 My Requests ({myRequests.length})
        </button>
      </div>

      {tab === 'items' && (
        <>
          <div className="flex gap-2 mb-6 flex-wrap">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items..."
              className="flex-1 min-w-[200px] px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg"
            />
            <button
              onClick={() => setShowCustomForm(true)}
              className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold text-sm"
            >
              ➕ Request Custom Item
            </button>
          </div>

          {loading ? <p className="text-slate-400">Loading...</p> : filtered.length === 0 ? (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
              <p className="text-slate-400 mb-2">No items in stock.</p>
              <p className="text-sm text-slate-500">Don't see what you need? Click "Request Custom Item"</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((item: any) => {
                const badge = getStockBadge(item);
                return (
                  <div key={item.id} className="bg-slate-800 border border-slate-700 rounded-xl p-5 hover:border-blue-500 transition">
                    <div className="flex justify-between items-start mb-3">
                      <div className="text-3xl">
                        {item.category === 'Peripherals' && '🖱️'}
                        {item.category === 'Cables' && '🔌'}
                        {item.category === 'Hardware' && '💻'}
                        {item.category === 'Networking' && '🌐'}
                        {item.category === 'Power' && '⚡'}
                        {item.category === 'Printer' && '🖨️'}
                        {item.category === 'Stationery' && '📄'}
                        {!['Peripherals', 'Cables', 'Hardware', 'Networking', 'Power', 'Printer', 'Stationery'].includes(item.category) && '📦'}
                      </div>
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${badge.color}`}>{badge.label}</span>
                    </div>
                    <h3 className="font-semibold mb-1">{item.name}</h3>
                    <p className="text-xs text-slate-400 mb-2">{item.category} • {item.sku || 'No SKU'}</p>
                    <p className="text-sm text-slate-400 mb-3">Available: <span className="text-white font-semibold">{item.quantity}</span> units</p>
                    <button
                      onClick={() => item.quantity > 0 && setSelectedItem(item)}
                      disabled={item.quantity === 0}
                      className={`w-full px-3 py-2 rounded-lg text-sm font-semibold ${item.quantity > 0 ? 'bg-blue-600 hover:bg-blue-500' : 'bg-slate-600 text-slate-400 cursor-not-allowed'}`}
                    >
                      {item.quantity > 0 ? '📩 Request' : '❌ Out of Stock'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'requests' && (
        <>
          {myRequests.length === 0 ? (
            <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
              <p className="text-slate-400">No requests yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {myRequests.map((req: any) => (
                <div key={req.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="font-semibold">{req.item?.name || req.customItemName}</h3>
                      <p className="text-xs text-slate-500">Quantity: {req.quantity} • {new Date(req.createdAt).toLocaleString()}</p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusBadge(req.status)}`}>{req.status}</span>
                  </div>
                  <p className="text-sm text-slate-400">Reason: {req.reason}</p>
                  {req.rejectionReason && <p className="text-xs text-red-400 mt-1">❌ Rejected: {req.rejectionReason}</p>}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Item Request Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-2">Request: {selectedItem.name}</h3>
            <p className="text-sm text-slate-400 mb-4">Available: {selectedItem.quantity} units</p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={selectedItem.quantity}
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 1 })}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Reason *</label>
                <textarea
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  required
                  rows={3}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg"
                />
              </div>
              <div className="flex gap-2">
                <button onClick={submitRequest} disabled={requesting || !formData.reason.trim()} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
                  {requesting ? 'Submitting...' : 'Submit Request'}
                </button>
                <button onClick={() => setSelectedItem(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Item Request Modal */}
      {showCustomForm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-2">Request Custom Item</h3>
            <p className="text-sm text-slate-400 mb-4">If item is not in stock, request it here</p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Item Name *</label>
                <input
                  type="text"
                  value={customForm.customItemName}
                  onChange={(e) => setCustomForm({ ...customForm, customItemName: e.target.value })}
                  placeholder="e.g. Wireless Mouse"
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Quantity</label>
                <input
                  type="number"
                  min={1}
                  value={customForm.quantity}
                  onChange={(e) => setCustomForm({ ...customForm, quantity: parseInt(e.target.value) || 1 })}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Reason *</label>
                <textarea
                  value={customForm.reason}
                  onChange={(e) => setCustomForm({ ...customForm, reason: e.target.value })}
                  required
                  rows={3}
                  className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg"
                />
              </div>
              <div className="flex gap-2">
                <button onClick={submitCustomRequest} disabled={requesting} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
                  {requesting ? 'Submitting...' : 'Submit Custom Request'}
                </button>
                <button onClick={() => setShowCustomForm(false)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
