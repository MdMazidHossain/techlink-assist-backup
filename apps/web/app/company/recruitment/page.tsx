'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../../../components/hrApi';

type Form = { title: string; description: string; requirements: string; salaryRange: string; deadline: string; isActive: boolean };
const EMPTY: Form = { title: '', description: '', requirements: '', salaryRange: '', deadline: '', isActive: true };
const INPUT = 'w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg';

export default function RecruitmentPage() {
  const [subdomain, setSubdomain] = useState('');
  const [circulars, setCirculars] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    if (!localStorage.getItem('token')) { window.location.href = '/login'; return; }
    try {
      const d = await api('/recruitment/circulars');
      setSubdomain(d.subdomain || '');
      setCirculars(Array.isArray(d.circulars) ? d.circulars : []);
    } catch (e: any) {
      setErr(e.message || 'Failed to load job circulars');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const iv = setInterval(() => { if (!document.hidden) load(); }, 30000);
    return () => clearInterval(iv);
  }, [load]);

  const today = new Date().toISOString().slice(0, 10);

  const openCreate = () => { setEditingId(null); setForm(EMPTY); setShowForm(true); setErr(''); setMsg(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const openEdit = (c: any) => {
    setEditingId(c.id);
    setForm({ title: c.title, description: c.description, requirements: c.requirements, salaryRange: c.salaryRange || '', deadline: c.deadlineDate, isActive: !!c.isActive });
    setShowForm(true); setErr(''); setMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setMsg(''); setSaving(true);
    try {
      if (editingId) {
        await api('/recruitment/circulars/' + editingId, { method: 'PUT', body: JSON.stringify(form) });
        setMsg('Job circular updated');
      } else {
        await api('/recruitment/circulars', { method: 'POST', body: JSON.stringify(form) });
        setMsg('Job circular created. Copy its public link and share it with candidates.');
      }
      setShowForm(false);
      setEditingId(null);
      await load();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c: any) => {
    if (!confirm('Are you sure?\n\nThis will delete "' + c.title + '" and all ' + c.applicantCount + ' applicant(s) with their CV files. This cannot be undone.')) return;
    setErr(''); setMsg('');
    try {
      await api('/recruitment/circulars/' + c.id, { method: 'DELETE' });
      setMsg('Job circular deleted');
      await load();
    } catch (ex: any) {
      setErr(ex.message || 'Failed to delete');
    }
  };

  const linkOf = (c: any) => window.location.origin + '/careers/apply/' + subdomain + '/' + c.id;
  const copyLink = async (c: any) => {
    const link = linkOf(c);
    try { await navigator.clipboard.writeText(link); setMsg('Link copied: ' + link); }
    catch (x) { window.prompt('Copy this link:', link); }
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">Careers &amp; Recruitment</h2>
          <p className="text-slate-400 text-sm mt-1">Post jobs, share the public link, and review applicants</p>
        </div>
        <button onClick={openCreate} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm">+ New Job Circular</button>
      </div>

      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm break-all">{msg}</div>}

      {showForm && (
        <form onSubmit={save} className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mb-6 space-y-4">
          <h3 className="text-lg font-semibold">{editingId ? 'Edit Job Circular' : 'New Job Circular'}</h3>
          <div>
            <label className="block text-sm font-medium mb-2">Job title *</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required maxLength={150} className={INPUT} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Job description *</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required rows={5} className={INPUT} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Requirements *</label>
            <textarea value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} required rows={4} className={INPUT} placeholder={'One per line or separated by commas, e.g.\nReact\nNode.js\n2 years experience'} />
            <p className="text-xs text-slate-500 mt-1">Auto Shortlist looks for each of these keywords inside the CV. Keep each item short.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Salary range (optional)</label>
              <input value={form.salaryRange} onChange={(e) => setForm({ ...form, salaryRange: e.target.value })} maxLength={100} className={INPUT} placeholder="e.g. 30,000 - 45,000 BDT" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Deadline *</label>
              <input type="date" value={form.deadline} min={editingId ? undefined : today} onChange={(e) => setForm({ ...form, deadline: e.target.value })} required className={INPUT} />
            </div>
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" className="w-5 h-5" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            <span className="text-sm">Active (candidates can apply)</span>
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">{saving ? 'Saving...' : editingId ? 'Save changes' : 'Create'}</button>
            <button type="button" onClick={() => { setShowForm(false); setEditingId(null); }} className="px-6 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
          </div>
        </form>
      )}

      {loading ? <p className="text-slate-400">Loading...</p> : circulars.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400">No job circulars yet. Click &quot;New Job Circular&quot; to post your first job.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {circulars.map((c) => (
            <div key={c.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-5">
              <div className="flex justify-between items-start gap-3 mb-2">
                <div className="min-w-0">
                  <p className="font-semibold text-lg break-words">{c.title}</p>
                  <p className="text-xs text-slate-400">Deadline: {c.deadlineDate}{c.salaryRange ? ' \u2022 ' + c.salaryRange : ''}</p>
                </div>
                <span className={'px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ' + (c.isClosed ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400')}>{c.isClosed ? 'Closed' : 'Open'}</span>
              </div>
              <p className="text-sm text-slate-400 line-clamp-2 mb-3">{c.description}</p>
              <div className="flex flex-wrap gap-2">
                <Link href={'/company/recruitment/' + c.id} className="px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded text-sm font-semibold">{'\u{1F465}'} Applicants ({c.applicantCount})</Link>
                <button onClick={() => copyLink(c)} className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded text-sm font-semibold">{'\u{1F517}'} Copy link</button>
                <a href={'/careers/apply/' + subdomain + '/' + c.id} target="_blank" rel="noopener noreferrer" className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded text-sm font-semibold">Open page</a>
                <button onClick={() => openEdit(c)} title="Edit" className="px-3 py-2 bg-yellow-600 hover:bg-yellow-500 rounded text-sm font-semibold">{'\u270F\uFE0F'} Edit</button>
                <button onClick={() => remove(c)} title="Delete" className="px-3 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-semibold">{'\u{1F5D1}\uFE0F'} Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}