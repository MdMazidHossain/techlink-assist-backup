'use client';

function fmt(v: any) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime()) ? '-' : d.toLocaleString();
}

export default function IspSubscriberDetails({ sub, routers, busy, error, ok, onClose, onToggle, onPush, onEdit, onDelete }: any) {
  const router = routers.find((r: any) => r.id === sub.routerId);
  const pkg = sub.ispPackage;
  const rows: Array<[string, any]> = [
    ['Customer code', sub.customerCode], ['Status', sub.status],
    ['Phone', sub.phone], ['Email', sub.email],
    ['Address', sub.address], ['Zone', [sub.zone, sub.subZone].filter(Boolean).join(' / ')],
    ['Package', pkg ? pkg.name + ' (' + pkg.bandwidthMbps + ' Mbps, ' + pkg.monthlyPrice + ')' : ''], ['Billing day', sub.billingDay],
    ['PPPoE username', sub.pppoeUsername], ['PPPoE password', sub.hasPassword ? 'Saved (hidden)' : 'Not set'],
    ['Static IP', sub.staticIp], ['ONU MAC', sub.onuMac],
    ['OLT port', sub.oltPort], ['GPS', sub.gpsLat !== null && sub.gpsLng !== null ? sub.gpsLat + ', ' + sub.gpsLng : ''],
    ['MikroTik router', router ? router.name + ' (' + router.ipAddress + ')' : sub.routerId ? 'Selected' : ''],
    ['MikroTik status', sub.mikrotikSyncStatus || 'NOT_PUSHED'],
    ['Last push', fmt(sub.mikrotikSyncedAt)], ['Created', fmt(sub.createdAt)],
  ];
  const btn = 'px-3 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 ';
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-900 text-white border border-slate-700 rounded-xl p-5 max-w-2xl w-full max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-3 mb-4">
          <h3 className="text-xl font-bold">{sub.name}</h3>
          <button onClick={onClose} className={btn + 'bg-slate-700 hover:bg-slate-600'}>Close</button>
        </div>
        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-3 text-sm">{error}</div>}
        {ok && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-3 text-sm">{ok}</div>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {rows.map(([k, v]) => (
            <div key={k} className="bg-slate-800 border border-slate-700 rounded-lg p-3">
              <p className="text-xs text-slate-400">{k}</p>
              <p className="text-sm break-words">{v === null || v === undefined || v === '' ? '-' : v}</p>
            </div>
          ))}
        </div>
        {sub.mikrotikSyncError && <p className="text-sm text-red-400 mt-3 break-words">MikroTik error: {sub.mikrotikSyncError}</p>}
        <div className="flex flex-wrap gap-2 mt-4">
          <button onClick={() => onToggle(sub)} className={btn + (sub.status === 'ACTIVE' ? 'bg-orange-600 hover:bg-orange-500' : 'bg-green-600 hover:bg-green-500')}>{sub.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</button>
          {sub.routerId && sub.pppoeUsername && <button onClick={() => onPush(sub)} disabled={busy} className={btn + 'bg-purple-600 hover:bg-purple-500'}>{busy ? 'Pushing...' : 'Push to MikroTik'}</button>}
          <button onClick={() => onEdit(sub)} className={btn + 'bg-blue-600 hover:bg-blue-500'}>Edit</button>
          <button onClick={() => onDelete(sub)} className={btn + 'bg-red-600 hover:bg-red-500'}>Delete</button>
        </div>
      </div>
    </div>
  );
}
