'use client';
import { useState } from 'react';
import AttendanceReports from '../../../components/AttendanceReports';
import HolidayCalendar from '../../../components/HolidayCalendar';
import EmployeeSchedules from '../../../components/EmployeeSchedules';
import { useLang } from '../../../lib/i18n';

export default function CompanyAttendancePage() {
  const { t } = useLang();
  const [tab, setTab] = useState<'reports' | 'schedules' | 'holidays'>('reports');

  const tabCls = (x: string) =>
    `px-4 py-2 rounded-lg text-sm font-semibold ${tab === x ? 'bg-blue-600' : 'bg-slate-800 border border-slate-700 hover:bg-slate-700'}`;

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">{t('attendance.title')}</h2>
        <p className="text-slate-400 text-sm mt-1">{t('attendance.subtitle')}</p>
        <a href="/company/settings?tab=attendance" className="text-xs text-blue-400 hover:text-blue-300">{t('attendance.rulesInSettings')} →</a>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        <button onClick={() => setTab('reports')} className={tabCls('reports')}>{t('attendance.tab.reports')}</button>
        <button onClick={() => setTab('schedules')} className={tabCls('schedules')}>{t('attendance.tab.schedules')}</button>
        <button onClick={() => setTab('holidays')} className={tabCls('holidays')}>{t('attendance.tab.holidays')}</button>
      </div>

      {tab === 'reports' && <AttendanceReports canEdit />}
      {tab === 'schedules' && <EmployeeSchedules />}
      {tab === 'holidays' && <HolidayCalendar />}
    </div>
  );
}