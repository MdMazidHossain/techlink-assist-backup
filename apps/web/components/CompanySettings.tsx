'use client';
import { useEffect, useRef, useState } from 'react';
import { api, API_URL, getToken, loadBlobUrl } from './hrApi';
import { useLang } from '../lib/i18n';

export default function CompanySettings() {
  const { t } = useLang();
  const [form, setForm] = useState({ name: '', contactEmail: '', contactPhone: '', address: '' });
  const [loaded, setLoaded] = useState(false);
  const [logo, setLogo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const loadLogo = async () => setLogo(await loadBlobUrl('/company/logo?t=' + Date.now()));

  useEffect(() => {
    (async () => {
      try {
        const d = await api('/company/info');
        setForm({ name: d.name || '', contactEmail: d.contactEmail || '', contactPhone: d.contactPhone || '', address: d.address || '' });
        if (d.hasLogo) await loadLogo();
      } catch (e: any) {
        setErr(e.message || 'Failed to load');
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setMsg(''); setSaving(true);
    try {
      await api('/company/info', { method: 'PATCH', body: JSON.stringify(form) });
      setMsg(t('settings.general.saved'));
    } catch (ex: any) {
      setErr(ex.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setErr(''); setMsg('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setErr('Only JPG, PNG or WEBP images are allowed'); return; }
    if (file.size > 2 * 1024 * 1024) { setErr('Image must be smaller than 2 MB'); return; }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(API_URL + '/company/logo', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + getToken() },
        body: fd,
      });
      let data: any = null;
      try { data = await res.json(); } catch (ex) { data = null; }
      if (!res.ok) {
        throw new Error(data && data.message ? (Array.isArray(data.message) ? data.message.join(', ') : data.message) : 'Upload failed');
      }
      await loadLogo();
      setMsg(t('settings.general.saved'));
    } catch (ex: any) {
      setErr(ex.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (!loaded) return <p className="text-slate-400">{t('common.loading')}</p>;

  const input = 'w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg';

  return (
    <form onSubmit={save} className="bg-slate-800 border border-slate-700 rounded-xl p-5 md:p-6 max-w-3xl">
      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      <div className="flex flex-wrap items-center gap-4 mb-6">
        {logo ? (
          <img src={logo} alt="Logo" className="w-20 h-20 rounded-xl object-contain bg-slate-900 border border-slate-700 p-1" />
        ) : (
          <div className="w-20 h-20 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-3xl">🏢</div>
        )}
        <div>
          <p className="text-sm font-medium mb-2">{t('settings.general.logo')}</p>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onLogo} className="hidden" />
          <button type="button" onClick={() => fileRef.current && fileRef.current.click()} disabled={uploading} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold disabled:opacity-50">
            {uploading ? t('profile.uploading') : t('settings.general.changeLogo')}
          </button>
          <p className="text-xs text-slate-500 mt-1">{t('settings.general.logoHint')}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-2">{t('settings.general.companyName')}</label>
          <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={100} className={input} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">{t('settings.general.email')}</label>
          <input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className={input} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">{t('settings.general.phone')}</label>
          <input type="text" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} maxLength={30} className={input} />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-2">{t('settings.general.address')}</label>
          <textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} rows={3} maxLength={300} className={input} />
        </div>
      </div>

      <button type="submit" disabled={saving} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
        {saving ? t('common.saving') : t('common.save')}
      </button>
    </form>
  );
}