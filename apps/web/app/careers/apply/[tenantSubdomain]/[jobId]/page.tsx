'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';

export default function CareersApplyPage() {
  const params = useParams() as any;
  const subdomain: string = Array.isArray(params.tenantSubdomain) ? params.tenantSubdomain[0] : params.tenantSubdomain;
  const jobId: string = Array.isArray(params.jobId) ? params.jobId[0] : params.jobId;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [logoBroken, setLogoBroken] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch('/api/careers/public/' + encodeURIComponent(subdomain) + '/' + encodeURIComponent(jobId))
      .then(async (r) => {
        if (!r.ok) { setNotFound(true); return; }
        setData(await r.json());
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [subdomain, jobId]);

  const pickFile = (f: File | null) => {
    setError('');
    if (!f) { setFile(null); return; }
    if (!(f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))) { setError('Please choose a PDF file.'); setFile(null); return; }
    if (f.size > 5 * 1024 * 1024) { setError('The CV must be 5 MB or smaller.'); setFile(null); return; }
    setFile(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!file) { setError('Please attach your CV (PDF).'); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('name', name);
      fd.append('email', email);
      fd.append('phone', phone);
      fd.append('cv', file);
      const res = await fetch('/api/careers/public/' + encodeURIComponent(subdomain) + '/' + encodeURIComponent(jobId) + '/apply', { method: 'POST', body: fd });
      if (!res.ok) {
        let j: any = null;
        try { j = await res.json(); } catch (x) { j = null; }
        const m = j && j.message ? (Array.isArray(j.message) ? j.message.join(', ') : j.message) : 'Could not submit your application. Please try again.';
        setError(res.status === 413 ? 'The CV must be 5 MB or smaller.' : m);
        return;
      }
      setDone(true);
    } catch (x) {
      setError('Could not reach the server. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const input = 'w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500';

  if (loading) return <div className="min-h-screen bg-slate-900 text-slate-400 flex items-center justify-center">Loading...</div>;

  if (notFound || !data) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6">
        <div className="max-w-md text-center">
          <div className="text-5xl mb-3">🔍</div>
          <h1 className="text-2xl font-bold mb-2">Job not found</h1>
          <p className="text-slate-400 text-sm">This job link is not valid, or the company is no longer accepting applications here.</p>
        </div>
      </div>
    );
  }

  const { company, job, closed } = data;
  const showLogo = !!company.logoUrl && !logoBroken && (String(company.logoUrl).startsWith('http') || String(company.logoUrl).startsWith('/'));

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="flex items-center gap-4 mb-8">
          {showLogo ? (
            <img src={company.logoUrl} alt={company.name} onError={() => setLogoBroken(true)} className="w-14 h-14 rounded-xl object-cover border border-slate-700 bg-slate-800" />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-2xl font-bold">{String(company.name || '?').charAt(0).toUpperCase()}</div>
          )}
          <div>
            <p className="text-sm text-slate-400">Careers at</p>
            <h2 className="text-xl sm:text-2xl font-bold">{company.name}</h2>
          </div>
        </div>

        <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5 sm:p-8 mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold break-words">{job.title}</h1>
          <div className="flex flex-wrap gap-2 mt-3 text-xs">
            <span className={'px-3 py-1 rounded-full font-semibold ' + (closed ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400')}>{closed ? 'Applications closed' : 'Open for applications'}</span>
            <span className="px-3 py-1 rounded-full bg-slate-700 text-slate-300">Deadline: {job.deadlineDate}</span>
            {job.salaryRange && <span className="px-3 py-1 rounded-full bg-slate-700 text-slate-300">Salary: {job.salaryRange}</span>}
          </div>
          <h3 className="mt-6 mb-2 font-semibold text-lg">Job Description</h3>
          <p className="text-slate-300 text-sm sm:text-base whitespace-pre-wrap break-words">{job.description}</p>
          <h3 className="mt-6 mb-2 font-semibold text-lg">Requirements</h3>
          <p className="text-slate-300 text-sm sm:text-base whitespace-pre-wrap break-words">{job.requirements}</p>
        </div>

        {done ? (
          <div className="bg-green-500/10 border border-green-500/40 rounded-2xl p-8 text-center">
            <div className="text-5xl mb-3">✅</div>
            <h2 className="text-2xl font-bold mb-2">Thank you!</h2>
            <p className="text-slate-300 text-sm">Your application has been received. We will contact you if you are shortlisted.</p>
          </div>
        ) : closed ? (
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 text-center text-slate-400 text-sm">
            The deadline for this job has passed, so the application form is closed.
          </div>
        ) : (
          <form onSubmit={submit} className="bg-slate-800 border border-slate-700 rounded-2xl p-5 sm:p-8 space-y-5">
            <h3 className="text-xl font-bold">Apply for this job</h3>
            {error && <div role="alert" className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg text-sm">{error}</div>}
            <div>
              <label className="block text-sm font-medium mb-2">Full name *</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} className={input} placeholder="Your full name" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Email *</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={150} className={input} placeholder="you@example.com" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Phone *</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required maxLength={20} className={input} placeholder="+8801XXXXXXXXX" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">CV (PDF, up to 5 MB) *</label>
              <input type="file" accept="application/pdf,.pdf" onChange={(e) => pickFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)} className="w-full text-sm text-slate-300 file:mr-3 file:px-4 file:py-2 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white file:font-semibold hover:file:bg-blue-500" />
              {file && <p className="text-xs text-slate-400 mt-2">{file.name} ({Math.round(file.size / 1024)} KB)</p>}
            </div>
            <button type="submit" disabled={busy} className="w-full py-3 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold disabled:opacity-50">{busy ? 'Submitting...' : 'Submit Application'}</button>
          </form>
        )}
      </div>
    </div>
  );
}