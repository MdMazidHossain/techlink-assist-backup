'use client';
import { useMemo, useState } from 'react';

type Perm = { key: string; label: string; description: string; category: string };

const ICONS: Record<string, string> = {
  Tickets: '\u{1F3AB}',
  Assets: '\u{1F4BB}',
  Employees: '\u{1F465}',
  Services: '\u{1F6CD}\uFE0F',
  Leave: '\u{1F3D6}\uFE0F',
  Troubleshooting: '\u{1F527}',
  'Knowledge Base': '\u{1F4DA}',
  Inventory: '\u{1F4E6}',
  Email: '\u{1F4E7}',
  Reports: '\u{1F4C8}',
  Audit: '\u{1F4DC}',
  Organization: '\u{1F3E2}',
  Support: '\u{1F4AC}',
  Billing: '\u{1F4B3}',
  Devices: '\u{1F5A5}\uFE0F',
  Attendance: '\u23F0',
  Payroll: '\u{1F4B5}',
};

const SENSITIVE = [
  'delete_ticket', 'delete_asset', 'delete_employee', 'create_employee', 'edit_employee',
  'send_email_campaign', 'view_audit_logs', 'view_billing', 'MANAGE_PAYROLL',
];

export default function PermissionsEditor({
  allPermissions,
  value,
  onChange,
  defaults,
}: {
  allPermissions: Perm[];
  value: string[];
  onChange: (next: string[]) => void;
  defaults: string[];
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'on' | 'off'>('all');

  const validKeys = useMemo(() => allPermissions.map((p) => p.key), [allPermissions]);
  const enabledCount = value.filter((k) => validKeys.includes(k)).length;
  const total = allPermissions.length;
  const pct = total > 0 ? Math.round((enabledCount / total) * 100) : 0;

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map: Record<string, Perm[]> = {};
    allPermissions.forEach((p) => {
      const on = value.includes(p.key);
      if (filter === 'on' && !on) return;
      if (filter === 'off' && on) return;
      if (q && !(p.label + ' ' + p.description + ' ' + p.key + ' ' + p.category).toLowerCase().includes(q)) return;
      if (!map[p.category]) map[p.category] = [];
      map[p.category].push(p);
    });
    return Object.entries(map);
  }, [allPermissions, value, search, filter]);

  const toggle = (key: string) => {
    onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  };

  const setCategory = (category: string, on: boolean) => {
    const keys = allPermissions.filter((p) => p.category === category).map((p) => p.key);
    onChange(on ? Array.from(new Set([...value, ...keys])) : value.filter((k) => !keys.includes(k)));
  };

  const btn = 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200';
  const seg = (x: string) =>
    `px-3 py-1.5 text-xs font-semibold ${filter === x ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`;

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden">
      <div className="p-4 md:p-5 border-b border-slate-700">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
          <div>
            <p className="text-base font-semibold text-white">Access &amp; Permissions</p>
            <p className="text-xs text-slate-400 mt-1">Choose which pages and actions this person can use.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onChange([...defaults])} className={btn}>Default set</button>
            <button type="button" onClick={() => onChange(allPermissions.map((p) => p.key))} className={btn}>Select all</button>
            <button type="button" onClick={() => onChange([])} className={btn + ' text-red-400'}>Clear all</button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div className="h-full bg-blue-500 transition-all" style={{ width: pct + '%' }} />
          </div>
          <span className="text-xs text-slate-300 whitespace-nowrap">{enabledCount} / {total} enabled</span>
        </div>
      </div>

      <div className="p-4 md:p-5 border-b border-slate-700 flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search permissions..."
          className="flex-1 min-w-[200px] px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm"
        />
        <div className="flex rounded-lg overflow-hidden border border-slate-700">
          <button type="button" onClick={() => setFilter('all')} className={seg('all')}>All</button>
          <button type="button" onClick={() => setFilter('on')} className={seg('on')}>Enabled</button>
          <button type="button" onClick={() => setFilter('off')} className={seg('off')}>Disabled</button>
        </div>
      </div>

      <div className="p-4 md:p-5">
        {groups.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">No permissions match your search.</p>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {groups.map(([category, perms]) => {
              const catKeys = allPermissions.filter((p) => p.category === category).map((p) => p.key);
              const onCount = catKeys.filter((k) => value.includes(k)).length;
              const allOn = onCount === catKeys.length;
              const badge =
                onCount === 0 ? 'bg-slate-700 text-slate-400' : allOn ? 'bg-green-500/20 text-green-400' : 'bg-blue-500/20 text-blue-400';
              return (
                <div key={category} className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{ICONS[category] || '\u{1F512}'}</span>
                      <span className="text-sm font-semibold text-white">{category}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge}`}>{onCount}/{catKeys.length}</span>
                    </div>
                    <button type="button" onClick={() => setCategory(category, !allOn)} className="text-xs font-semibold text-blue-400 hover:text-blue-300">
                      {allOn ? 'Turn all off' : 'Turn all on'}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-700/60">
                    {perms.map((p) => {
                      const on = value.includes(p.key);
                      return (
                        <button
                          type="button"
                          key={p.key}
                          role="switch"
                          aria-checked={on}
                          onClick={() => toggle(p.key)}
                          className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-700/40 transition-colors"
                        >
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
                              {p.label}
                              {SENSITIVE.includes(p.key) && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-400">Sensitive</span>
                              )}
                            </span>
                            <span className="block text-xs text-slate-400 mt-0.5">{p.description}</span>
                          </span>
                          <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${on ? 'bg-blue-600' : 'bg-slate-600'}`}>
                            <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}