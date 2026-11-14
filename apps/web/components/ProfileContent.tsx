'use client';
import { useEffect, useRef, useState } from 'react';
import { api, API_URL, getToken, loadBlobUrl } from './hrApi';
import { useLang } from '../lib/i18n';

const ROLE_BADGE: Record<string, string> = {
  COMPANY_ADMIN: 'bg-orange-500/20 text-orange-400',
  TECHNICIAN: 'bg-purple-500/20 text-purple-400',
  EMPLOYEE: 'bg-blue-500/20 text-blue-400',
  SUPER_ADMIN: 'bg-red-500/20 text-red-400',
};

export default function ProfileContent({ showTitle = false }: { showTitle?: boolean }) {
  const { t } = useLang();
  const [profile, setProfile] = useState<any>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwErr, setPwErr] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const loadAll = async () => {
    try {
      const p = await api('/users/me/profile');
      setProfile(p);
      setImageUrl(p.hasImage ? await loadBlobUrl('/users/profile-image/' + p.id + '?t=' + Date.now()) : null);
    } catch (e: any) {
      setErr(e.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    setErr(''); setMsg('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setErr('Only JPG, PNG or WEBP images are allowed'); return; }
    if (file.size > 2 * 1024 * 1024) { setErr('Image must be smaller than 2 MB'); return; }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(API_URL + '/users/upload-image', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + getToken() },
        body: fd,
      });
      let data: any = null;
      try { data = await res.json(); } catch (ex) { data = null; }
      if (!res.ok) {
        throw new Error(data && data.message ? (Array.isArray(data.message) ? data.message.join(', ') : data.message) : 'Upload failed');
      }
      setMsg(t('profile.photoUpdated'));
      await loadAll();
      window.dispatchEvent(new Event('profile-updated'));
    } catch (ex: any) {
      setErr(ex.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwErr(''); setPwMsg('');
    if (pw.newPassword.length < 8) { setPwErr(t('profile.pwShort')); return; }
    if (pw.newPassword !== pw.confirm) { setPwErr(t('profile.pwMismatch')); return; }
    setPwBusy(true);
    try {
      await api('/users/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: pw.currentPassword, newPassword: pw.newPassword }),
      });
      setPwMsg(t('profile.passwordChanged'));
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (ex: any) {
      setPwErr(ex.message || 'Failed to change password');
    } finally {
      setPwBusy(false);
    }
  };

  if (loading) return <p className="text-slate-400">{t('common.loading')}</p>;

  const initials = profile ? ((profile.firstName || '?')[0] + ((profile.lastName || '')[0] || '')).toUpperCase() : '?';
  const shiftText = profile
    ? (profile.shiftName || (profile.hasCustomSchedule ? t('profile.customSchedule') : t('profile.defaultSchedule'))) +
      (profile.workStartTime ? ' (' + profile.workStartTime + ' - ' + profile.workEndTime + ')' : '')
    : '';
  const info = profile ? [
    { label: t('profile.email'), value: profile.email },
    { label: t('profile.department'), value: profile.department || '-' },
    { label: t('profile.designation'), value: profile.designation || '-' },
    { label: t('profile.branch'), value: profile.branch || '-' },
    { label: t('profile.shift'), value: shiftText },
    { label: t('profile.role'), value: profile.role },
  ] : [];

  return (
    <div className="max-w-4xl">
      {showTitle && <h2 className="text-2xl md:text-3xl font-bold mb-6">{t('profile.title')}</h2>}
      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{msg}</div>}

      {profile && (
        <>
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5 md:p-8 mb-6">
            <div className="flex flex-wrap items-center gap-5 mb-6">
              {imageUrl ? (
                <img src={imageUrl} alt="Profile" className="w-24 h-24 rounded-full object-cover border-2 border-slate-600" />
              ) : (
                <div className="w-24 h-24 rounded-full bg-slate-700 border-2 border-slate-600 flex items-center justify-center text-3xl font-bold text-slate-300">{initials}</div>
              )}
              <div>
                <p className="text-xl font-bold">{profile.firstName} {profile.lastName}</p>
                <span className={`inline-block mt-1 px-2 py-1 rounded text-xs font-semibold ${ROLE_BADGE[profile.role] || 'bg-slate-600/30 text-slate-300'}`}>{profile.role}</span>
                <div className="mt-3">
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} className="hidden" />
                  <button onClick={() => fileRef.current && fileRef.current.click()} disabled={uploading} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm font-semibold disabled:opacity-50">
                    {uploading ? t('profile.uploading') : t('profile.changePhoto')}
                  </button>
                  <p className="text-xs text-slate-500 mt-1">{t('profile.photoHint')}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {info.map((i) => (
                <div key={i.label} className="bg-slate-900 rounded-xl p-4">
                  <p className="text-xs text-slate-400">{i.label}</p>
                  <p className="text-sm font-medium mt-1 break-words">{i.value}</p>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={changePassword} className="bg-slate-800 border border-slate-700 rounded-2xl p-5 md:p-8 max-w-xl">
            <h3 className="text-lg font-semibold mb-4">{t('profile.changePassword')}</h3>
            {pwErr && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{pwErr}</div>}
            {pwMsg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{pwMsg}</div>}

            <label className="block text-sm font-medium mb-2">{t('profile.currentPassword')}</label>
            <input type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg mb-4" />

            <label className="block text-sm font-medium mb-2">{t('profile.newPassword')}</label>
            <input type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required minLength={8} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg mb-4" />

            <label className="block text-sm font-medium mb-2">{t('profile.confirmPassword')}</label>
            <input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required minLength={8} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg mb-5" />

            <button type="submit" disabled={pwBusy} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
              {pwBusy ? t('common.saving') : t('profile.changePassword')}
            </button>
          </form>
        </>
      )}
    </div>
  );
}