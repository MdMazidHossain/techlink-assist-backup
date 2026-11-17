'use client';
import { useEffect, useState } from 'react';
import { api } from './hrApi';

export default function EmailSmtpSettings() {
  const [form, setForm] = useState({ smtpHost: 'smtp.gmail.com', smtpPort: 587, smtpSecure: false, smtpUser: '', smtpPass: '', smtpFrom: '' });
  const [hasPassword, setHasPassword] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const d = await api('/company/smtp');
        setForm({ smtpHost: d.smtpHost || 'smtp.gmail.com', smtpPort: d.smtpPort || 587, smtpSecure: Boolean(d.smtpSecure), smtpUser: d.smtpUser || '', smtpPass: '', smtpFrom: d.smtpFrom || '' });
        setHasPassword(Boolean(d.hasPassword));
      } catch (e: any) { setErr(e.message || 'Failed to load SMTP settings'); }
      finally { setLoaded(true); }
    })();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setMsg(''); setSaving(true);
    try {
      const res = await api('/company/smtp', { method: 'PATCH', body: JSON.stringify(form) });
      setMsg(res.message || 'SMTP settings saved');
      if (form.smtpPass) setHasPassword(true);
      setForm({ ...form, smtpPass: '' });
    } catch (ex: any) { setErr(ex.message || 'Failed to save SMTP settings'); }
    finally { setSaving(false); }
  };

  const sendTest = async () => {
    setErr(''); setMsg(''); setTesting(true);
    try {
      const res = await api('/company/smtp/test', { method: 'POST', body: JSON.stringify({ ...form, testTo: testTo || form.smtpUser }) });
      setMsg(res.message || 'Test email sent!');
    } catch (ex: any) { setErr(ex.message || 'SMTP test failed'); }
    finally { setTesting(false); }
  };

  if (!loaded) return <p className="text-slate-400">Loading SMTP settings...</p>;
  const input = 'w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm';

  return (
    <form onSubmit={save} className="bg-slate-800 border border-slate-700 rounded-xl p-5 md:p-6 max-w-3xl space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Custom Company Email (SMTP)</h3>
        <p className="text-xs text-slate-400 mt-1">Configure your own Gmail (with 16-digit App Password) or custom domain SMTP so email campaigns go directly from your company email. If left blank, emails use system delivery with your logged-in Admin/HR email as Reply-To.</p>
      </div>
      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg text-sm">{msg}</div>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2"><label className="block text-sm font-medium mb-1">SMTP Host</label><input type="text" placeholder="smtp.gmail.com" value={form.smtpHost} onChange={(e) => setForm({ ...form, smtpHost: e.target.value })} className={input} /></div>
        <div><label className="block text-sm font-medium mb-1">SMTP Port</label><input type="number" placeholder="587" value={form.smtpPort} onChange={(e) => setForm({ ...form, smtpPort: Number(e.target.value) })} className={input} /></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium mb-1">SMTP Email / Username</label><input type="email" placeholder="hr@yourcompany.com" value={form.smtpUser} onChange={(e) => setForm({ ...form, smtpUser: e.target.value })} className={input} /></div>
        <div><label className="block text-sm font-medium mb-1">App Password {hasPassword && <span className="text-xs text-green-400">(Saved)</span>}</label><input type="password" placeholder={hasPassword ? '•••••••••••• (leave blank to keep)' : '16-digit Gmail App Password'} value={form.smtpPass} onChange={(e) => setForm({ ...form, smtpPass: e.target.value })} className={input} /></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        <div><label className="block text-sm font-medium mb-1">Sender Display Name (Optional)</label><input type="text" placeholder='"My Company HR" <hr@yourcompany.com>' value={form.smtpFrom} onChange={(e) => setForm({ ...form, smtpFrom: e.target.value })} className={input} /></div>
        <div className="pt-5"><label className="inline-flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={form.smtpSecure} onChange={(e) => setForm({ ...form, smtpSecure: e.target.checked })} className="rounded bg-slate-900 border-slate-700" /><span>Use SSL/TLS (Port 465)</span></label></div>
      </div>
      <div className="border-t border-slate-700 pt-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]"><label className="block text-xs text-slate-400 mb-1">Test Recipient Email</label><input type="email" placeholder="Enter email to receive test mail" value={testTo} onChange={(e) => setTestTo(e.target.value)} className={input} /></div>
        <button type="button" onClick={sendTest} disabled={testing} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold disabled:opacity-50">{testing ? 'Sending Test...' : 'Send Test Email'}</button>
        <button type="submit" disabled={saving} className="px-5 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold disabled:opacity-50">{saving ? 'Saving...' : 'Save SMTP Settings'}</button>
      </div>
    </form>
  );
}
