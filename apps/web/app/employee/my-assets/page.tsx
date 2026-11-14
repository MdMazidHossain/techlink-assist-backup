'use client';
import { useEffect, useState } from 'react';

export default function MyAssetsPage() {
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    fetch('/api/assets/my-assets', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => { setAssets(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold mb-6">My Assets</h2>
      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : assets.length === 0 ? (
        <p className="text-slate-400">No assets assigned to you.</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Type</th>
                <th className="px-6 py-3">Serial Number</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id} className="border-t border-slate-700">
                  <td className="px-6 py-4">{a.name}</td>
                  <td className="px-6 py-4">{a.type}</td>
                  <td className="px-6 py-4 font-mono text-sm">{a.serialNumber || 'N/A'}</td>
                  <td className="px-6 py-4">{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
