'use client';
import { useEffect, useState } from 'react';
import CompanySettings from '../../../components/CompanySettings';
import EmailSmtpSettings from '../../../components/EmailSmtpSettings';
import ProfileContent from '../../../components/ProfileContent';
import BillingPanel from '../../../components/BillingPanel';
import AttendanceSettings from '../../../components/AttendanceSettings';
import ShiftManager from '../../../components/ShiftManager';
import LateDeductionSettings from '../../../components/LateDeductionSettings';
import AbsenceHalfDaySettings from '../../../components/AbsenceHalfDaySettings';
import LanguageSettings from '../../../components/LanguageSettings';
import { useLang } from '../../../lib/i18n';

const TABS = ['general', 'email', 'profile', 'billing', 'attendance', 'language'] as const;
type Tab = (typeof TABS)[number];

export default function SettingsPage() {
  const { t } = useLang();
  const [tab, setTab] = useState<Tab>('general');

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('tab');
    if (p && (TABS as readonly string[]).includes(p)) setTab(p as Tab);
  }, []);

  const go = (x: Tab) => {
    setTab(x);
    window.history.replaceState(null, '', '?tab=' + x);
  };

  const tabCls = (x: Tab) =>
    `px-4 py-2 rounded-lg text-sm font-semibold ${tab === x ? 'bg-blue-600' : 'bg-slate-800 border border-slate-700 hover:bg-slate-700'}`;

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">{t('nav.settings')}</h2>
        <p className="text-slate-400 text-sm mt-1">{t('settings.subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map((x) => (
          <button key={x} onClick={() => go(x)} className={tabCls(x)}>
            {x === 'email' ? 'Email / SMTP' : t('settings.tab.' + x)}
          </button>
        ))}
      </div>

      {tab === 'general' && <CompanySettings />}
      {tab === 'email' && <EmailSmtpSettings />}
      {tab === 'profile' && <ProfileContent />}
      {tab === 'billing' && <BillingPanel />}
      {tab === 'attendance' && (
        <div className="space-y-8">
          <div>
            <h3 className="text-xl font-semibold mb-1">{t('settings.attendance.rules')}</h3>
            <p className="text-sm text-slate-400 mb-4 max-w-3xl">{t('settings.attendance.rulesHint')}</p>
            <AttendanceSettings />
            <LateDeductionSettings />
            <AbsenceHalfDaySettings />
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-4">{t('settings.attendance.shifts')}</h3>
            <ShiftManager />
          </div>
        </div>
      )}
      {tab === 'language' && <LanguageSettings />}
    </div>
  );
}
