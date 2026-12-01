'use client';

const CARDS = [
  { key: 'ACTIVE', label: 'Active', cls: 'text-green-400' },
  { key: 'SUSPENDED', label: 'Suspended', cls: 'text-red-400' },
  { key: 'EXPIRED', label: 'Expired', cls: 'text-orange-400' },
  { key: 'PENDING', label: 'Pending', cls: 'text-yellow-400' },
];

// Counts come from /isp/subscribers/summary (the whole database, not only the rows in the table)
export default function IspSubscriberSummary({ summary, status, packageId, shown, onStatus, onPackage, onAll }: any) {
  if (!summary) return <p className="text-slate-400 text-sm mb-4">Loading summary...</p>;
  const box = (on: boolean) => 'text-left bg-slate-800 border rounded-xl p-4 hover:border-blue-500 ' + (on ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-700');
  return (
    <div className="mb-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-3">
        <button type="button" onClick={onAll} className={box(!status && !packageId)}>
          <p className="text-xs text-slate-400">Total users</p>
          <p className="text-2xl font-bold">{summary.total}</p>
        </button>
        {CARDS.map((c) => (
          <button type="button" key={c.key} onClick={() => onStatus(status === c.key ? '' : c.key)} className={box(status === c.key)}>
            <p className="text-xs text-slate-400">{c.label}</p>
            <p className={'text-2xl font-bold ' + c.cls}>{(summary.byStatus && summary.byStatus[c.key]) || 0}</p>
          </button>
        ))}
      </div>
      {summary.packages.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {summary.packages.map((p: any) => (
            <button type="button" key={p.id} onClick={() => onPackage(packageId === p.id ? '' : p.id)}
              className={'px-3 py-1 rounded-full text-xs font-semibold border ' + (packageId === p.id ? 'bg-blue-600 border-blue-500' : 'bg-slate-800 border-slate-700 hover:border-blue-500')}>
              {p.name}: {p.count}
            </button>
          ))}
        </div>
      )}
      {summary.pushFailed > 0 && <p className="text-xs text-red-400">{summary.pushFailed} subscriber(s) have a failed MikroTik push.</p>}
      {shown >= 1000 && <p className="text-xs text-yellow-300">The table shows only the newest 1000 matching rows. The counts above are complete. Use search or filters to find others.</p>}
    </div>
  );
}
