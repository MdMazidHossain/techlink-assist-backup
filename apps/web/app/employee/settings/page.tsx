'use client';
import LanguageSettings from '../../../components/LanguageSettings';
import { useLang } from '../../../lib/i18n';

export default function Page() {
  const { t } = useLang();
  return (
    <div className="p-4 md:p-8">
      <h2 className="text-2xl md:text-3xl font-bold mb-6">{t('nav.settings')}</h2>
      <LanguageSettings />
    </div>
  );
}