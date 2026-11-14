'use client';
import { useEffect, useState } from 'react';

export default function DevicesPage() {
  const [devices, setDevices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = '/login'; return; }
    fetch('/api/devices', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((d) => setDevices(Array.isArray(d) ? d : []))
      .catch(() => setDevices([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-8">
      <h2 className="text-3xl font-bold mb-6">Devices</h2>

      {/* Installation Guide */}
      <div className="bg-blue-500/10 border border-blue-500/50 rounded-xl p-6 mb-8">
        <h3 className="text-xl font-semibold text-blue-400 mb-3">📖 How to Add a Device</h3>
        <div className="space-y-2 text-sm text-slate-300">
          <p><strong>Step 1:</strong> Download the TechLink Assist Windows Agent from <a href="#" className="text-blue-400 underline">this link</a></p>
          <p><strong>Step 2:</strong> Install the agent on any Windows computer (Server, Desktop, Laptop)</p>
          <p><strong>Step 3:</strong> The agent will auto-register with your tenant</p>
          <p><strong>Step 4:</strong> Device will appear in the table below with CPU/RAM/Disk stats</p>
          <p className="text-xs text-slate-500 mt-3">Note: Agent runs as a background service and sends updates every 60 seconds</p>
        </div>
      </div>

      {loading ? <p className="text-slate-400">Loading devices...</p> : devices.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400 mb-2">No devices registered yet.</p>
          <p className="text-sm text-slate-500">Install the Windows Agent on any computer to see it here.</p>
        </div>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3">Hostname</th>
                <th className="px-6 py-3">OS</th>
                <th className="px-6 py-3">CPU</th>
                <th className="px-6 py-3">RAM</th>
                <th className="px-6 py-3">Disk</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Last Heartbeat</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => (
                <tr key={d.id} className="border-t border-slate-700">
                  <td className="px-6 py-4 font-medium">{d.hostname}</td>
                  <td className="px-6 py-4 text-sm text-slate-400">{d.osInfo || 'N/A'}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-16 bg-slate-700 rounded-full h-2">
                        <div className={`h-2 rounded-full ${d.cpuUsage > 80 ? 'bg-red-500' : d.cpuUsage > 50 ? 'bg-yellow-500' : 'bg-green-500'}`} style={{ width: `${d.cpuUsage || 0}%` }} />
                      </div>
                      <span className="text-xs">{d.cpuUsage || 0}%</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-16 bg-slate-700 rounded-full h-2">
                        <div className={`h-2 rounded-full ${d.ramUsage > 80 ? 'bg-red-500' : d.ramUsage > 50 ? 'bg-yellow-500' : 'bg-green-500'}`} style={{ width: `${d.ramUsage || 0}%` }} />
                      </div>
                      <span className="text-xs">{d.ramUsage || 0}%</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-16 bg-slate-700 rounded-full h-2">
                        <div className={`h-2 rounded-full ${d.diskUsage > 80 ? 'bg-red-500' : d.diskUsage > 50 ? 'bg-yellow-500' : 'bg-green-500'}`} style={{ width: `${d.diskUsage || 0}%` }} />
                      </div>
                      <span className="text-xs">{d.diskUsage || 0}%</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${d.status === 'ONLINE' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>{d.status}</span>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-400">{new Date(d.lastHeartbeat).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

