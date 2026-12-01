'use client';
import { MODULE_GROUPS, ALL_MODULES, MODULE_LABELS, PLAN_LABELS, presetModules } from '../lib/modules';

export default function ModulePicker({
  planType,
  modules,
  onChange,
}: {
  planType: string;
  modules: string[];
  onChange: (planType: string, modules: string[]) => void;
}) {
  const chosen = new Set(modules);

  const pickPlan = (p: string) => {
    if (p === 'CUSTOM') onChange('CUSTOM', modules);
    else onChange(p, presetModules(p));
  };

  const toggle = (m: string) => {
    const next = chosen.has(m) ? modules.filter((x) => x !== m) : [...modules, m];
    onChange('CUSTOM', next);
  };

  const setGroup = (list: string[], on: boolean) => {
    const next = on ? Array.from(new Set([...modules, ...list])) : modules.filter((x) => list.indexOf(x) === -1);
    onChange('CUSTOM', next);
  };

  const group = (title: string, list: string[]) => {
    const onCount = list.filter((m) => chosen.has(m)).length;
    const allOn = onCount === list.length;
    return (
      <div key={title}>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {title} <span className="text-slate-500 normal-case font-normal">({onCount}/{list.length})</span>
          </p>
          <button type="button" onClick={() => setGroup(list, !allOn)} className="text-xs font-semibold text-blue-400 hover:text-blue-300">
            {allOn ? 'Turn all off' : 'Turn all on'}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {list.map((m) => (
            <label key={m} className={'flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer text-sm ' + (chosen.has(m) ? 'bg-blue-600/20 border-blue-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-300')}>
              <input type="checkbox" checked={chosen.has(m)} onChange={() => toggle(m)} className="accent-blue-500" />
              <span>{MODULE_LABELS[m] || m}</span>
            </label>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 space-y-4 text-white">
      <div>
        <label className="block text-sm font-medium mb-2">Plan Type</label>
        <select value={planType} onChange={(e) => pickPlan(e.target.value)} className="px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg w-full">
          {Object.keys(PLAN_LABELS).map((k) => (
            <option key={k} value={k}>{PLAN_LABELS[k]}</option>
          ))}
        </select>
        <p className="text-xs text-slate-500 mt-1">Choosing a plan fills in its modules. Changing a checkbox below switches the plan to Custom.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Access &amp; Permissions <span className="text-slate-400 font-normal">({modules.length} of {ALL_MODULES.length} enabled)</span></p>
        <div className="flex gap-2">
          <button type="button" onClick={() => onChange('CUSTOM', ALL_MODULES.slice())} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs font-semibold">Select All</button>
          <button type="button" onClick={() => onChange('CUSTOM', [])} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs font-semibold">Clear All</button>
        </div>
      </div>

      {MODULE_GROUPS.map((g) => group(g.title, g.modules))}
    </div>
  );
}