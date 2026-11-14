'use client';
import { useEffect, useState } from 'react';

const COMMON_PROBLEMS = [
  { id: 0, category: 'Network', title: 'Internet Not Working', description: 'Cannot access websites', icon: '🌐', fix: 'ipconfig /flushdns && ipconfig /renew' },
  { id: 1, category: 'Network', title: 'Slow Internet', description: 'Internet is very slow', icon: '🐌', fix: 'ipconfig /flushdns' },
  { id: 2, category: 'Printer', title: 'Printer Not Responding', description: 'Printer stuck', icon: '🖨️', fix: 'net stop spooler && net start spooler' },
  { id: 3, category: 'Performance', title: 'Computer Slow', description: 'PC is slow', icon: '⚡', fix: 'cleanmgr /sagerun:1' },
  { id: 4, category: 'Performance', title: 'High RAM Usage', description: 'RAM full', icon: '💾', fix: 'Restart background apps' },
  { id: 5, category: 'Windows', title: 'Windows Update Issues', description: 'Update failing', icon: '🪟', fix: 'wuauclt /detectnow' },
  { id: 6, category: 'Windows', title: 'Corrupt System Files', description: 'System errors', icon: '⚠️', fix: 'sfc /scannow' },
  { id: 7, category: 'Audio', title: 'No Sound', description: 'Audio not working', icon: '🔊', fix: 'net stop audiosrv && net start audiosrv' },
  { id: 8, category: 'Disk', title: 'Low Disk Space', description: 'Disk almost full', icon: '💿', fix: 'cleanmgr /sagerun:1' },
];

export default function EmployeeTroubleshooting() {
  const [diagnostics, setDiagnostics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProblem, setSelectedProblem] = useState<any>(null);
  const [fixing, setFixing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [scanning, setScanning] = useState(false);

  const getToken = () => localStorage.getItem('token');

  const fetchDiagnostics = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    try {
      const res = await fetch('/api/troubleshooting/diagnostics', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setDiagnostics(Array.isArray(data) ? data : []);
    } catch { setDiagnostics([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchDiagnostics(); }, []);

  const runDiagnose = async (problem: any) => {
    setScanning(true);
    const token = getToken();
    try {
      const res = await fetch('/api/troubleshooting/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ problemId: problem.id }),
      });
      if (res.ok) {
        setSelectedProblem(problem);
        fetchDiagnostics();
      }
    } catch {}
    finally { setScanning(false); }
  };

  const runFix = async () => {
    if (!selectedProblem) return;
    setFixing(true);
    const token = getToken();
    try {
      const res = await fetch('/api/troubleshooting/scan', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (res.ok) {
        alert(`✅ ${selectedProblem.title} — Fix applied!`);
        setSelectedProblem(null);
        fetchDiagnostics();
      } else {
        alert('❌ Failed to fix');
      }
    } catch {
      alert('❌ Error');
    } finally {
      setFixing(false);
    }
  };

  const createTicketForProblem = async (problem: any) => {
    const token = getToken();
    const res = await fetch('/api/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        subject: `Issue: ${problem.title}`,
        description: `Problem: ${problem.title}\nDetails: ${problem.description}\nAuto-fix failed. Need IT support.`,
        priority: 'MEDIUM',
        target: 'IT',
      }),
    });
    
    if (res.ok) {
      alert('✅ Ticket created! IT team will contact you.');
      window.location.href = '/employee/tickets';
    } else {
      alert('❌ Failed to create ticket');
    }
  };

  const categories = ['All', ...Array.from(new Set(COMMON_PROBLEMS.map(p => p.category)))];
  const filtered = selectedCategory === 'All' ? COMMON_PROBLEMS : COMMON_PROBLEMS.filter(p => p.category === selectedCategory);
  const unresolved = diagnostics.filter((d: any) => !d.isResolved);

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Smart Troubleshooting</h2>
        <p className="text-slate-400 text-sm mt-1">Select a problem and we'll try to fix it automatically</p>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1 rounded-lg text-sm font-semibold ${selectedCategory === cat ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {filtered.map((problem) => (
          <div key={problem.id} className="bg-slate-800 border border-slate-700 rounded-xl p-5 hover:border-blue-500 transition">
            <div className="flex items-start gap-3 mb-3">
              <span className="text-3xl">{problem.icon}</span>
              <div className="flex-1">
                <p className="text-xs text-blue-400 font-semibold">{problem.category}</p>
                <h3 className="font-semibold">{problem.title}</h3>
                <p className="text-sm text-slate-400 mt-1">{problem.description}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => runDiagnose(problem)}
                disabled={scanning}
                className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {scanning ? 'Scanning...' : '🔍 Diagnose'}
              </button>
              <button
                onClick={() => createTicketForProblem(problem)}
                className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold"
              >
                🎫 Ticket
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Detected Issues */}
      <div className="mb-4">
        <h3 className="text-xl font-semibold mb-3">🔴 Detected Issues ({unresolved.length})</h3>
        {unresolved.length === 0 ? (
          <div className="bg-green-500/10 border border-green-500/50 rounded-xl p-4">
            <p className="text-green-400 text-sm">✅ All clear! No issues detected.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {unresolved.map((diag: any) => (
              <div key={diag.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex justify-between items-center">
                <div>
                  <p className="font-semibold">{diag.title}</p>
                  <p className="text-sm text-slate-400">{diag.description}</p>
                </div>
                <button
                  onClick={async () => {
                    const token = getToken();
                    await fetch(`/api/troubleshooting/diagnostics/${diag.id}/resolve`, {
                      method: 'POST',
                      headers: { Authorization: `Bearer ${token}` },
                    });
                    fetchDiagnostics();
                  }}
                  className="px-3 py-1 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold"
                >
                  Mark Fixed
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fix Modal */}
      {selectedProblem && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
            <div className="text-center mb-4">
              <div className="text-6xl mb-3">{selectedProblem.icon}</div>
              <h3 className="text-xl font-bold">{selectedProblem.title}</h3>
              <p className="text-sm text-slate-400 mt-1">{selectedProblem.description}</p>
            </div>
            <div className="bg-slate-900 rounded-lg p-3 mb-4">
              <p className="text-xs text-slate-500 mb-1">Fix to apply:</p>
              <p className="text-sm font-mono text-green-400">{selectedProblem.fix}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={runFix} disabled={fixing} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
                {fixing ? 'Fixing...' : '⚡ Fix Now'}
              </button>
              <button onClick={() => setSelectedProblem(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
