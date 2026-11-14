'use client';
import { useEffect, useState } from 'react';

export default function TroubleshootingPage() {
  const [catalog, setCatalog] = useState<any[]>([]);
  const [diagnostics, setDiagnostics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [fixingId, setFixingId] = useState<string | null>(null);
  const [diagnosingId, setDiagnosingId] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);

  const getToken = () => localStorage.getItem('token');

  const fetchAll = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    try {
      const [catRes, diagRes] = await Promise.all([
        fetch('/api/troubleshooting/catalog', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/troubleshooting/diagnostics', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const catData = await catRes.json();
      const diagData = await diagRes.json();
      setCatalog(Array.isArray(catData) ? catData : []);
      setDiagnostics(Array.isArray(diagData) ? diagData : []);
    } catch { setDiagnostics([]); setCatalog([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, []);

  // Diagnose a specific problem
  const diagnoseProblem = async (problemId: number) => {
    setDiagnosingId(problemId);
    const token = getToken();
    try {
      const res = await fetch('/api/troubleshooting/diagnose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ problemId }),
      });
      if (res.ok) {
        await fetchAll();
        alert(`✅ Diagnosed. Check the "Detected Issues" section below.`);
      } else {
        alert('❌ Diagnosis failed');
      }
    } catch {
      alert('❌ Error');
    } finally { setDiagnosingId(null); }
  };

  // Run full scan
  const runScan = async () => {
    setScanning(true);
    const token = getToken();
    try {
      await fetch('/api/troubleshooting/scan', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      await fetchAll();
    } catch {}
    finally { setScanning(false); }
  };

  // Fix an issue
  const fixIssue = async (id: string) => {
    if (!confirm('⚠️ This will attempt to fix the issue. Continue?')) return;
    setFixingId(id);
    const token = getToken();
    try {
      const res = await fetch(`/api/troubleshooting/diagnostics/${id}/fix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok) {
        alert(`✅ ${data.message || 'Issue fixed!'}`);
        await fetchAll();
      } else {
        alert(`❌ Failed: ${data.message || 'Unknown error'}`);
      }
    } catch (err: any) {
      alert(`❌ Error: ${err.message}`);
    } finally { setFixingId(null); }
  };

  const categories = ['All', ...Array.from(new Set(catalog.map((c: any) => c.category)))];
  const filteredCatalog = selectedCategory === 'All' ? catalog : catalog.filter((c: any) => c.category === selectedCategory);
  const unresolvedDiagnostics = diagnostics.filter((d: any) => !d.isResolved);

  if (loading) return <div className="p-8 text-slate-400">Loading...</div>;

  return (
    <div className="p-8">
      <div className="mb-6">
        <h2 className="text-3xl font-bold">Smart Troubleshooting Center</h2>
        <p className="text-slate-400 text-sm mt-1">Select a problem, diagnose it, then click Fix Now</p>
      </div>

      {/* Problem Catalog */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold mb-3">📋 Common IT Problems</h3>
        <div className="flex gap-2 mb-4 flex-wrap">
          {categories.map((cat: any) => (
            <button key={cat} onClick={() => setSelectedCategory(cat)} className={`px-3 py-1 rounded-lg text-sm font-semibold ${selectedCategory === cat ? 'bg-blue-600' : 'bg-slate-700 hover:bg-slate-600'}`}>{cat}</button>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredCatalog.map((problem: any) => (
            <div key={problem.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <p className="text-xs text-blue-400 font-semibold">{problem.category}</p>
                  <h4 className="font-semibold mt-1">{problem.title}</h4>
                  <p className="text-sm text-slate-400 mt-1">{problem.description}</p>
                  <p className="text-xs text-slate-500 mt-2 font-mono">Fix: {problem.fix}</p>
                </div>
                <button
                  onClick={() => diagnoseProblem(problem.id)}
                  disabled={diagnosingId === problem.id}
                  className="ml-3 px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold disabled:opacity-50"
                >
                  {diagnosingId === problem.id ? '...' : '🔍 Diagnose'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Scan Button */}
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold">🔴 Detected Issues ({unresolvedDiagnostics.length})</h3>
        <button onClick={runScan} disabled={scanning} className="px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold disabled:opacity-50">
          {scanning ? 'Scanning...' : '🔍 Run Full Scan'}
        </button>
      </div>

      {unresolvedDiagnostics.length === 0 ? (
        <div className="bg-green-500/10 border border-green-500/50 rounded-xl p-6 text-center">
          <p className="text-green-400 font-semibold">✅ All clear! No issues detected.</p>
          <p className="text-sm text-slate-500 mt-1">Click "Diagnose" on any problem above to test.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {unresolvedDiagnostics.map((diag: any) => (
            <div key={diag.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex justify-between items-center">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="font-semibold">{diag.title}</h4>
                  <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                    diag.severity === 'CRITICAL' ? 'bg-red-500/20 text-red-400' :
                    diag.severity === 'WARNING' ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-blue-500/20 text-blue-400'
                  }`}>{diag.severity}</span>
                </div>
                <p className="text-sm text-slate-400">{diag.description}</p>
                {diag.device && <p className="text-xs text-slate-500 mt-1">Device: {diag.device.hostname}</p>}
              </div>
              <button
                onClick={() => fixIssue(diag.id)}
                disabled={fixingId === diag.id}
                className="ml-4 px-5 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50"
              >
                {fixingId === diag.id ? 'Fixing...' : '⚡ Fix Now'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
