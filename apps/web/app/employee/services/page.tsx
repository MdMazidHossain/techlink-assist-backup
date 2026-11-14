'use client';
import { useEffect, useState } from 'react';
import { usePermissions } from '../../../lib/usePermissions';
import Link from 'next/link';

export default function ServiceCatalogPage() {
  const { loading: permLoading, hasPermission } = usePermissions();
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedService, setSelectedService] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [error, setError] = useState('');

  const getToken = () => localStorage.getItem('token');

  const fetchServices = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    try {
      const res = await fetch('/api/service-catalog', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setServices(Array.isArray(data) ? data : []);
    } catch { setServices([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchServices(); }, []);

  const canRequest = hasPermission('request_service');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
    
    if (!canRequest) {
      setError('You do not have permission to request services. Please contact your admin.');
      return;
    }
    
    setError('');
    setSubmitting(true);
    const token = getToken();
    
    try {
      const res = await fetch('/api/service-catalog/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ catalogId: selectedService.id, reason, notes }),
      });
      
      if (res.ok) {
        alert(`✅ Request submitted for: ${selectedService.name}`);
        setSelectedService(null);
        setReason('');
        setNotes('');
        window.location.href = '/employee/my-requests';
      } else {
        const err = await res.json();
        setError(err.message || 'Failed to submit request');
      }
    } catch (err: any) {
      setError(err.message || 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = ['All', ...Array.from(new Set(services.map((s: any) => s.category)))];
  const filtered = selectedCategory === 'All' ? services : services.filter((s: any) => s.category === selectedCategory);

  if (loading || permLoading) return <div className="p-8 text-slate-400">Loading...</div>;

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">IT Service Catalog</h2>
        <p className="text-slate-400 text-sm mt-1">Request IT services. No IT department needed.</p>
      </div>

      {!canRequest && (
        <div className="bg-red-500/10 border border-red-500/50 rounded-xl p-4 mb-6">
          <p className="text-red-400 text-sm">
            ⚠️ You don't have permission to request IT services. Please contact your Company Admin.
          </p>
        </div>
      )}

      {error && (
        <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">
          {error}
        </div>
      )}

      <div className="flex gap-2 mb-6 flex-wrap">
        {categories.map((cat: any) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1 rounded-lg text-sm font-semibold ${selectedCategory === cat ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((service: any) => (
          <div key={service.id} className="bg-slate-800 border border-slate-700 rounded-xl p-5 hover:border-blue-500 transition-colors">
            <div className="text-4xl mb-2">{service.icon || '📦'}</div>
            <h3 className="font-semibold text-lg mb-1">{service.name}</h3>
            <p className="text-sm text-slate-400 mb-3">{service.description}</p>
            <div className="flex justify-between items-center">
              <span className="text-xs text-slate-500">⏱️ ~{service.estimatedDays} day(s)</span>
              <button
                onClick={() => canRequest && setSelectedService(service)}
                disabled={!canRequest}
                className={`px-3 py-1 rounded text-sm font-semibold ${canRequest ? 'bg-blue-600 hover:bg-blue-500' : 'bg-slate-600 text-slate-400 cursor-not-allowed'}`}
              >
                {canRequest ? 'Request' : '🔒 No Access'}
              </button>
            </div>
          </div>
        ))}

        {/* Other Request: for anything not in the catalog -> opens the New Ticket page */}
        <div className="bg-slate-800 border border-dashed border-slate-600 rounded-xl p-5 hover:border-blue-500 transition-colors">
          <div className="text-4xl mb-2">✨</div>
          <h3 className="font-semibold text-lg mb-1 text-white">Other Request</h3>
          <p className="text-sm text-slate-400 mb-3">
            Can&apos;t find what you need? Send a custom request to IT, HR, Admin or Sales.
          </p>
          <div className="flex justify-end">
            <Link
              href="/employee/new-ticket"
              className="px-3 py-1 rounded text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white"
            >
              ✨ Other Request
            </Link>
          </div>
        </div>
      </div>

      {selectedService && canRequest && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-lg w-full">
            <div className="flex justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">{selectedService.icon} {selectedService.name}</h3>
                <p className="text-sm text-slate-400 mt-1">{selectedService.description}</p>
              </div>
              <button onClick={() => setSelectedService(null)} className="text-slate-400 hover:text-white text-2xl">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Why do you need this? *</label>
                <textarea value={reason} onChange={(e) => setReason(e.target.value)} required rows={3} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" placeholder="Explain the reason for your request..." />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Additional Notes (optional)</label>
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" placeholder="Any specific requirements?" />
              </div>
              <div className="flex gap-2">
                <button type="submit" disabled={submitting} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
                <button type="button" onClick={() => setSelectedService(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
