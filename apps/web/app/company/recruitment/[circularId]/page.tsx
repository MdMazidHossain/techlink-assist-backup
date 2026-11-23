'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, downloadBlob } from '../../../../components/hrApi';
import SearchBar from '../../../../components/SearchBar';

const STATUSES = ['PENDING', 'SHORTLISTED', 'REJECTED', 'INTERVIEWED', 'HIRED'];
const INPUT = 'w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg';

function badge(s: string) {
  if (s === 'SHORTLISTED') return 'bg-green-500/20 text-green-400';
  if (s === 'REJECTED') return 'bg-red-500/20 text-red-400';
  if (s === 'INTERVIEWED') return 'bg-purple-500/20 text-purple-400';
  if (s === 'HIRED') return 'bg-blue-500/20 text-blue-400';
  return 'bg-yellow-500/20 text-yellow-400';
}

export default function ApplicantsPage() {
  const params = useParams() as any;
  const circularId: string = Array.isArray(params.circularId) ? params.circularId[0] : params.circularId;

  const [circular, setCircular] = useState<any>(null);
  const [applicants, setApplicants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const [minScore, setMinScore] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [threshold, setThreshold] = useState('50');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const [showInvite, setShowInvite] = useState(false);
  const [sending, setSending] = useState(false);
  const [inv, setInv] = useState({ date: '', time: '10:00', mode: 'Office', location: '', subject: '', body: '', saveTemplate: false });

  const load = useCallback(async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      const q = '?status=' + encodeURIComponent(status) + '&search=' + encodeURIComponent(search.trim()) + '&minScore=' + minScore;
      const d = await api('/recruitment/circulars/' + circularId + '/applicants' + q);
      setCircular(d.circular);
      setApplicants(Array.isArray(d.applicants) ? d.applicants : []);
    } catch (e: any) {
      setErr(e.message || 'Failed to load applicants');
    } finally {
      setLoading(false);
    }
  }, [circularId, status, search, minScore]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    const iv = setInterval(() => { if (!document.hidden) load(); }, 30000);
    return () => clearInterval(iv);
  }, [load]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const selectShortlisted = () => setSelected(applicants.filter((a) => a.status === 'SHORTLISTED').map((a) => a.id));

  const setApplicantStatus = async (id: string, st: string) => {
    setErr(''); setMsg('');
    try {
      await api('/recruitment/applicants/' + id + '/status', { method: 'PATCH', body: JSON.stringify({ status: st }) });
      await load();
    } catch (e: any) {
      setErr(e.message || 'Failed to change status');
    }
  };

  const autoShortlist = async () => {
    if (!confirm('Auto Shortlist will read the CV of every PENDING applicant and set Shortlisted or Rejected by keyword match. Continue?')) return;
    setErr(''); setMsg(''); setBusy(true);
    try {
      const r = await api('/recruitment/circulars/' + circularId + '/auto-shortlist', { method: 'POST', body: JSON.stringify({ threshold: Number(threshold) }) });
      setMsg('Checked ' + r.checked + ' CV(s): ' + r.shortlisted + ' shortlisted, ' + r.rejected + ' rejected' + (r.unreadable > 0 ? ', ' + r.unreadable + ' could not be read' : '') + '.');
      await load();
    } catch (e: any) {
      setErr(e.message || 'Auto shortlist failed');
    } finally {
      setBusy(false);
    }
  };

  const downloadCv = async (a: any) => {
    setErr('');
    try { await downloadBlob('/recruitment/applicants/' + a.id + '/cv', a.name.replace(/\s+/g, '-') + '-CV.pdf'); }
    catch (e: any) { setErr(e.message || 'Could not download the CV'); }
  };

  const openInvite = async () => {
    setErr(''); setMsg('');
    try {
      const t = await api('/recruitment/interview-template');
      setInv((v) => ({ ...v, subject: t.subject, body: t.body }));
    } catch (e: any) { /* defaults */ }
    setShowInvite(true);
  };

  const sendInvites = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setMsg(''); setSending(true);
    try {
      const r = await api('/recruitment/circulars/' + circularId + '/interview-invites', {
        method: 'POST',
        body: JSON.stringify({ applicantIds: selected, date: inv.date, time: inv.time, mode: inv.mode, location: inv.location, subject: inv.subject, body: inv.body, saveTemplate: inv.saveTemplate }),
      });
      setMsg('Invitations sent: ' + r.sent + (r.failed > 0 ? '. Failed: ' + r.failed : '.'));
      setShowInvite(false);
      setSelected([]);
      await load();
    } catch (ex: any) {
      setErr(ex.message || 'Could not send invitations');
    } finally {
      setSending(false);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="p-4 md:p-8">
      <Link href="/company/recruitment" className="text-sm text-blue-400 hover:text-blue-300">&larr; Back to job circulars</Link>
      <div className="mt-3 mb-6">
        <h2 className="text-2xl md:text-3xl font-bold break-words">{circular ? circular.title : 'Applicants'}</h2>
        {circular && <p className="text-slate-400 text-sm mt-1">{circular.applicantCount} applicant(s) &bull; Deadline {circular.deadlineDate}</p>}
      </div>

      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 mb-4 grid grid-cols-1 md:grid-cols-5 gap-3">
        <SearchBar onSearch={setSearch} placeholder="Search name or email" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={INPUT}>
          <option value="ALL">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={minScore} onChange={(e) => setMinScore(e.target.value)} className={INPUT}>
          <option value="">Any match score</option>
          <option value="30">Score 30% and above</option>
          <option value="50">Score 50% and above</option>
          <option value="70">Score 70% and above</option>
          <option value="90">Score 90% and above</option>
        </select>
        <div className="flex gap-2 md:col-span-2">
          <input type="number" min={0} max={100} value={threshold} onChange={(e) => setThreshold(e.target.value)} title="Minimum match score" className="w-24 px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
          <button onClick={autoShortlist} disabled={busy} className="flex-1 px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg font-semibold text-sm disabled:opacity-50">{busy ? 'Reading CVs...' : '✨ Auto Shortlist'}</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <button onClick={selectShortlisted} className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold">Select all shortlisted</button>
        <button onClick={() => setSelected([])} disabled={selected.length === 0} className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold disabled:opacity-50">Clear ({selected.length})</button>
        <button onClick={openInvite} disabled={selected.length === 0} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold disabled:opacity-50">📧 Send Interview Invites ({selected.length})</button>
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : applicants.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center text-slate-400">{(search || status !== 'ALL' || minScore) ? 'No results found' : 'No applicants found.'}</div>
      ) : (
        <div className="space-y-3">
          {applicants.map((a) => (
            <div key={a.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <input type="checkbox" className="w-5 h-5 mt-1 shrink-0" checked={selected.includes(a.id)} onChange={() => toggle(a.id)} />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold break-words">{a.name}</p>
                      <p className="text-xs text-slate-400 break-all">{a.email} &bull; {a.phone}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={'px-2 py-1 rounded text-xs font-semibold ' + (a.matchScore === null || a.matchScore === undefined ? 'bg-slate-700 text-slate-400' : a.matchScore >= 70 ? 'bg-green-500/20 text-green-400' : a.matchScore >= 40 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400')}>
                        Match: {a.matchScore === null || a.matchScore === undefined ? '-' : a.matchScore + '%'}
                      </span>
                      <span className={'px-2 py-1 rounded text-xs font-semibold ' + badge(a.status)}>{a.status}</span>
                    </div>
                  </div>
                  {a.interviewDate && (
                    <p className="text-xs text-purple-300 mt-2">Interview: {new Date(a.interviewDate).toISOString().slice(0, 10)} {a.interviewTime} &bull; {a.interviewMode} &bull; {a.interviewLocation}</p>
                  )}
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button onClick={() => downloadCv(a)} className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded text-xs font-semibold">⬇️ CV</button>
                    <button onClick={() => setApplicantStatus(a.id, 'SHORTLISTED')} className="px-3 py-1.5 bg-green-600 hover:bg-green-500 rounded text-xs font-semibold">Shortlist</button>
                    <button onClick={() => setApplicantStatus(a.id, 'REJECTED')} className="px-3 py-1.5 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Reject</button>
                    <select value={a.status} onChange={(e) => setApplicantStatus(a.id, e.target.value)} className="px-2 py-1.5 bg-slate-900 border border-slate-700 rounded text-xs">
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showInvite && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <form onSubmit={sendInvites} className="bg-slate-800 border border-slate-700 rounded-xl p-5 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold">Send Interview Invites</h3>
                <p className="text-sm text-slate-400">{selected.length} applicant(s) selected</p>
              </div>
              <button type="button" onClick={() => setShowInvite(false)} className="text-slate-400 hover:text-white text-2xl">✕</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium mb-2">Date *</label>
                <input type="date" min={today} value={inv.date} onChange={(e) => setInv({ ...inv, date: e.target.value })} required className={INPUT} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Time *</label>
                <input type="time" value={inv.time} onChange={(e) => setInv({ ...inv, time: e.target.value })} required className={INPUT} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Mode *</label>
                <select value={inv.mode} onChange={(e) => setInv({ ...inv, mode: e.target.value })} className={INPUT}>
                  <option value="Online">Online</option>
                  <option value="Office">Office</option>
                  <option value="Phone">Phone</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Location or link *</label>
              <input value={inv.location} onChange={(e) => setInv({ ...inv, location: e.target.value })} required maxLength={300} className={INPUT} placeholder="Office address, meeting link or phone number" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Email subject</label>
              <input value={inv.subject} onChange={(e) => setInv({ ...inv, subject: e.target.value })} maxLength={200} className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Email message</label>
              <textarea value={inv.body} onChange={(e) => setInv({ ...inv, body: e.target.value })} rows={9} className={INPUT + ' font-mono text-sm'} />
              <p className="text-xs text-slate-500 mt-1">Placeholders: [Name] [Date] [Time] [Mode] [Location] [Job Title] [Company]</p>
            </div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" className="w-5 h-5" checked={inv.saveTemplate} onChange={(e) => setInv({ ...inv, saveTemplate: e.target.checked })} />
              <span className="text-sm">Save this subject and message as my template</span>
            </label>
            <div className="flex gap-2">
              <button type="submit" disabled={sending} className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold disabled:opacity-50">{sending ? 'Sending...' : 'Send Invites'}</button>
              <button type="button" onClick={() => setShowInvite(false)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}