'use client';
import { useLang } from '../lib/i18n';

export default function LanguageSettings() {
  const { lang, setLang, t } = useLang();

  const btn = (active: boolean) =>
    `flex-1 px-6 py-4 rounded-xl border text-lg font-semibold transition ${
      active ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-700'
    }`;

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 md:p-6 max-w-3xl">
      <h3 className="text-xl font-semibold mb-1">{t('settings.language.title')}</h3>
      <p className="text-sm text-slate-400 mb-5">{t('settings.language.hint')}</p>
      <div className="flex gap-3 mb-4">
        <button onClick={() => setLang('en')} className={btn(lang === 'en')}>English</button>
        <button onClick={() => setLang('bn')} className={btn(lang === 'bn')}>বাংলা</button>
      </div>
      <p className="text-xs text-slate-500">{t('settings.language.note')}</p>
    </div>
  );
}