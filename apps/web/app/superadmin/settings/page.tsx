'use client';
import { useEffect, useState } from 'react';
import ProfileContent from '../../../components/ProfileContent';
import LanguageSettings from '../../../components/LanguageSettings';
import { useLang } from '../../../lib/i18n';

const TABS = ['platform', 'profile', 'language'] as const;
type Tab = (typeof TABS)[number];

export default function PlatformSettings() {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>('platform');
  const [saved, setSaved] = useState(false);
  const [settings, setSettings] = useState({ platformName: 'TechLink Assist', supportEmail: 'support@itsmpro.com' });

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('tab');
    if (p && (TABS as readonly string[]).includes(p)) setTab(p as Tab);
  }, []);

  const go = (x: Tab) => {
    setTab(x);
    window.history.replaceState(null, '', '?tab=' + x);
  };

  const handleSave = () => { setSaved(true); setTimeout(() => setSaved(false), 3000); };

  const tabCls = (x: Tab) =>
    `px-4 py-2 rounded-lg text-sm font-semibold ${tab === x ? 'bg-blue-600' : 'bg-slate-800 border border-slate-700 hover:bg-slate-700'}`;

  return (
    <div className="p-4 md:p-8">
      <h2 className="text-2xl md:text-3xl font-bold mb-6">{t('nav.settings')}</h2>

      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map((x) => (
          <button key={x} onClick={() => go(x)} className={tabCls(x)}>{t('settings.tab.' + x)}</button>
        ))}
      </div>

      {tab === 'platform' && (
        <div className="max-w-3xl">
          {saved && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4">✅ Settings saved!</div>}
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
            <h3 className="text-xl font-semibold mb-4">Platform Information</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Platform Name</label>
                <input type="text" value={settings.platformName} onChange={(e) => setSettings({ ...settings, platformName: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Support Email</label>
                <input type="email" value={settings.supportEmail} onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
              </div>
              <button onClick={handleSave} className="px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold">{t('common.save')}</button>
            </div>
          </div>
        </div>
      )}
      {tab === 'profile' && <ProfileContent />}
      {tab === 'language' && <LanguageSettings />}
    </div>
  );
}