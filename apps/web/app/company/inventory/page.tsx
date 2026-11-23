'use client';
import { useEffect, useState } from 'react';
import SearchBar from '../../../components/SearchBar';

export default function InventoryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalItems: 0, totalQuantity: 0, totalValue: 0, lowStockCount: 0, outOfStockCount: 0 });
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', sku: '', category: 'Peripherals', description: '', quantity: 0, minStock: 5, unitPrice: 0, supplier: '', location: '' });
  const [selected, setSelected] = useState<any>(null);
  const [stockAction, setStockAction] = useState<'IN' | 'OUT' | null>(null);
  const [stockQty, setStockQty] = useState(1);
  const [stockNotes, setStockNotes] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const getToken = () => localStorage.getItem('token');

  const fetchData = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [iRes, sRes] = await Promise.all([
        fetch('/api/inventory?search=' + encodeURIComponent(search) + '&category=' + encodeURIComponent(category), { headers }).then(r => r.json()),
        fetch('/api/inventory/stats', { headers }).then(r => r.json()),
      ]);
      setItems(Array.isArray(iRes) ? iRes : []);
      setStats(sRes);
    } catch { setItems([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [search, category]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getToken();
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(formData),
    });
    if (res.ok) {
      setShowForm(false);
      setFormData({ name: '', sku: '', category: 'Peripherals', description: '', quantity: 0, minStock: 5, unitPrice: 0, supplier: '', location: '' });
      fetchData();
    } else {
      const err = await res.json();
      alert(err.message || 'Failed to add item');
    }
  };

  const handleStock = async () => {
    if (!selected || !stockAction) return;
    const token = getToken();
    const endpoint = stockAction === 'IN' ? 'stock-in' : 'stock-out';
    const res = await fetch(`/api/inventory/${selected.id}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ quantity: stockQty, notes: stockNotes }),
    });
    if (res.ok) {
      setSelected(null);
      setStockAction(null);
      setStockQty(1);
      setStockNotes('');
      fetchData();
    } else {
      const err = await res.json();
      alert(err.message || 'Failed');
    }
  };

  const deleteItem = async (id: string) => {
    if (!confirm('Delete this item?')) return;
    const token = getToken();
    await fetch(`/api/inventory/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    fetchData();
  };

  const filteredItems = filter === 'all' ? items : filter === 'low' ? items.filter((i: any) => i.isLowStock && i.quantity > 0) : items.filter((i: any) => i.quantity === 0);

  const getStockBadge = (item: any) => {
    if (item.quantity === 0) return { label: 'Out of Stock', color: 'bg-red-500/20 text-red-400' };
    if (item.isLowStock) return { label: 'Low Stock', color: 'bg-yellow-500/20 text-yellow-400' };
    return { label: 'In Stock', color: 'bg-green-500/20 text-green-400' };
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">Inventory & Spare Parts</h2>
          <p className="text-slate-400 text-sm mt-1">Track IT stock — mice, keyboards, cables, hardware</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">
          {showForm ? 'Cancel' : '+ Add Item'}
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-4">
          <p className="text-blue-100 text-sm">Total Items</p>
          <p className="text-3xl font-bold mt-1">{stats.totalItems}</p>
        </div>
        <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl p-4">
          <p className="text-green-100 text-sm">Total Quantity</p>
          <p className="text-3xl font-bold mt-1">{stats.totalQuantity}</p>
        </div>
        <div className="bg-gradient-to-br from-yellow-600 to-yellow-700 rounded-xl p-4">
          <p className="text-yellow-100 text-sm">Low Stock</p>
          <p className="text-3xl font-bold mt-1">⚠️ {stats.lowStockCount}</p>
        </div>
        <div className="bg-gradient-to-br from-red-600 to-red-700 rounded-xl p-4">
          <p className="text-red-100 text-sm">Out of Stock</p>
          <p className="text-3xl font-bold mt-1">🚫 {stats.outOfStockCount}</p>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input type="text" placeholder="Item Name *" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <input type="text" placeholder="SKU" value={formData.sku} onChange={(e) => setFormData({ ...formData, sku: e.target.value })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
              <option value="Peripherals">Peripherals</option>
              <option value="Cables">Cables</option>
              <option value="Hardware">Hardware</option>
              <option value="Networking">Networking</option>
              <option value="Power">Power</option>
              <option value="Printer">Printer</option>
              <option value="Stationery">Stationery</option>
              <option value="Other">Other</option>
            </select>
            <input type="number" placeholder="Quantity" value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 0 })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <input type="number" placeholder="Min Stock (alert)" value={formData.minStock} onChange={(e) => setFormData({ ...formData, minStock: parseInt(e.target.value) || 0 })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <input type="number" placeholder="Unit Price (৳)" value={formData.unitPrice} onChange={(e) => setFormData({ ...formData, unitPrice: parseFloat(e.target.value) || 0 })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <input type="text" placeholder="Supplier" value={formData.supplier} onChange={(e) => setFormData({ ...formData, supplier: e.target.value })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            <input type="text" placeholder="Location (e.g. Store Room)" value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className="px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
          </div>
          <button type="submit" className="mt-4 px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">Add Item</button>
        </form>
      )}

      <div className="flex flex-wrap gap-2 items-center mb-4">
        <SearchBar onSearch={setSearch} placeholder="Search by item name or SKU..." />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white">
          <option value="">All Categories</option>
          <option value="Peripherals">Peripherals</option>
          <option value="Cables">Cables</option>
          <option value="Hardware">Hardware</option>
          <option value="Networking">Networking</option>
          <option value="Power">Power</option>
          <option value="Printer">Printer</option>
          <option value="Stationery">Stationery</option>
          <option value="Other">Other</option>
        </select>
      </div>

      {/* Filter */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button onClick={() => setFilter('all')} className={`px-4 py-1 rounded-lg text-sm font-semibold ${filter === 'all' ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}>All ({items.length})</button>
        <button onClick={() => setFilter('low')} className={`px-4 py-1 rounded-lg text-sm font-semibold ${filter === 'low' ? 'bg-yellow-600' : 'bg-slate-700 hover:bg-slate-600'}`}>⚠️ Low ({stats.lowStockCount})</button>
        <button onClick={() => setFilter('out')} className={`px-4 py-1 rounded-lg text-sm font-semibold ${filter === 'out' ? 'bg-red-600' : 'bg-slate-700 hover:bg-slate-600'}`}>🚫 Out ({stats.outOfStockCount})</button>
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : filteredItems.length === 0 ? (
        <p className="text-slate-400">{(search || category) ? 'No results found' : 'No items found.'}</p>
      ) : (
        <>
        <div className="hidden md:block bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Min</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item: any) => {
                const badge = getStockBadge(item);
                return (
                  <tr key={item.id} className="border-t border-slate-700">
                    <td className="px-4 py-3 font-medium">{item.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{item.sku || '-'}</td>
                    <td className="px-4 py-3 text-sm">{item.category}</td>
                    <td className="px-4 py-3 font-bold">{item.quantity}</td>
                    <td className="px-4 py-3 text-sm text-slate-400">{item.minStock}</td>
                    <td className="px-4 py-3 text-sm">৳{item.unitPrice}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${badge.color}`}>{badge.label}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => { setSelected(item); setStockAction('IN'); }} className="px-2 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold">+ In</button>
                        <button onClick={() => { setSelected(item); setStockAction('OUT'); }} className="px-2 py-1 bg-orange-600 hover:bg-orange-500 rounded text-xs font-semibold">- Out</button>
                        <button onClick={() => deleteItem(item.id)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">✕</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="md:hidden space-y-3">
          {filteredItems.map((item: any) => {
            const badge = getStockBadge(item);
            return (
              <div key={item.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
                <div className="flex justify-between items-start gap-3 mb-2">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{item.name}</p>
                    <p className="text-xs text-slate-400">{item.category}{item.sku ? ' • ' + item.sku : ''}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ${badge.color}`}>{badge.label}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center mb-3">
                  <div><p className="text-[11px] text-slate-400">Stock</p><p className="text-lg font-bold">{item.quantity}</p></div>
                  <div><p className="text-[11px] text-slate-400">Min</p><p className="text-lg font-bold text-slate-300">{item.minStock}</p></div>
                  <div><p className="text-[11px] text-slate-400">Price</p><p className="text-lg font-bold text-slate-300">৳{item.unitPrice}</p></div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => { setSelected(item); setStockAction('IN'); }} className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-500 rounded text-sm font-semibold">+ In</button>
                  <button onClick={() => { setSelected(item); setStockAction('OUT'); }} className="flex-1 px-3 py-2 bg-orange-600 hover:bg-orange-500 rounded text-sm font-semibold">- Out</button>
                  <button onClick={() => deleteItem(item.id)} className="px-3 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-semibold">✕</button>
                </div>
              </div>
            );
          })}
        </div>
      </>
      )}

      {selected && stockAction && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-2">{stockAction === 'IN' ? '📥 Stock In' : '📤 Stock Out'}</h3>
            <p className="text-slate-400 mb-4">{selected.name} — Current: {selected.quantity}</p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Quantity</label>
                <input type="number" min={1} value={stockQty} onChange={(e) => setStockQty(parseInt(e.target.value) || 1)} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Notes (optional)</label>
                <input type="text" value={stockNotes} onChange={(e) => setStockNotes(e.target.value)} placeholder="e.g. Purchased from ABC supplier" className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
              </div>
              <div className="flex gap-2">
                <button onClick={handleStock} className={`flex-1 px-4 py-2 rounded-lg font-semibold ${stockAction === 'IN' ? 'bg-green-600 hover:bg-green-500' : 'bg-orange-600 hover:bg-orange-500'}`}>
                  {stockAction === 'IN' ? `Add ${stockQty}` : `Remove ${stockQty}`}
                </button>
                <button onClick={() => { setSelected(null); setStockAction(null); }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

