'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, hasPermission, formatTime, formatMinutes } from './hrApi';

const HOLD_MS = 3000;
const POLL_MS = 15000;
// true = block the check-in / check-out when the GPS location cannot be read
const REQUIRE_LOCATION = false;

type PunchKind = 'clock-in' | 'clock-out';

function readPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('GPS is not supported on this device'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => {
        if (e.code === 1) reject(new Error('Location permission was denied'));
        else if (e.code === 3) reject(new Error('Location request timed out'));
        else reject(new Error('Location is unavailable'));
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}

// Free reverse geocoding (OpenStreetMap Nominatim). Falls back to coordinates.
async function addressFor(lat: number, lng: number): Promise<string> {
  const fallback = lat.toFixed(5) + ', ' + lng.toFixed(5);
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(
      'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=en&lat=' + lat + '&lon=' + lng,
      { signal: ctrl.signal },
    );
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const j = await res.json();
    const name = j && typeof j.display_name === 'string' ? j.display_name : '';
    return name ? name.slice(0, 250) : fallback;
  } catch {
    return fallback;
  }
}

function LocationLine({ text, lat, lng }: { text?: string | null; lat?: number | null; lng?: number | null }) {
  const hasCoords = typeof lat === 'number' && typeof lng === 'number';
  if (!text && !hasCoords) return <p className="text-xs text-slate-500 mt-1">No location saved</p>;
  return (
    <div className="mt-1">
      <p className="text-xs text-slate-300 break-words">{'\u{1F4CD} ' + (text || lat + ', ' + lng)}</p>
      {hasCoords && (
        <a
          href={'https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lng + '#map=17/' + lat + '/' + lng}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-400 hover:text-blue-300"
        >
          {(lat as number).toFixed(5) + ', ' + (lng as number).toFixed(5) + ' (map)'}
        </a>
      )}
    </div>
  );
}

export default function HoldPunchCard() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [today, setToday] = useState<any>(null);
  const [loadErr, setLoadErr] = useState('');
  const [now, setNow] = useState(new Date());
  const [holding, setHolding] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'locating' | 'saving'>('idle');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startRef = useRef(0);
  const busyRef = useRef(false);
  const touchAtRef = useRef(0);

  const loadToday = useCallback(async () => {
    try {
      const t = await api('/attendance/today');
      setToday(t);
      setLoadErr('');
    } catch (e: any) {
      setLoadErr(e && e.message ? e.message : 'Could not load attendance');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await api('/users/me/permissions');
        const ok = hasPermission(r.permissions, 'USE_ATTENDANCE');
        if (cancelled) return;
        setAllowed(ok);
        if (ok) await loadToday();
      } catch {
        if (!cancelled) setAllowed(false);
      }
    })();
    return () => { cancelled = true; };
  }, [loadToday]);

  useEffect(() => {
    if (!allowed) return;
    const c = setInterval(() => setNow(new Date()), 1000);
    const p = setInterval(() => {
      if (!document.hidden && !busyRef.current && !timerRef.current) loadToday();
    }, POLL_MS);
    return () => { clearInterval(c); clearInterval(p); };
  }, [allowed, loadToday]);

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const att = today ? today.attendance : null;
  const isOpen = !!att && !att.clockOut;
  const isDone = !!att && !!att.clockOut;
  const kind: PunchKind = isOpen ? 'clock-out' : 'clock-in';

  const stopTimer = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  const cancelHold = () => {
    stopTimer();
    setHolding(false);
    setElapsed(0);
  };

  const punch = async (k: PunchKind) => {
    busyRef.current = true;
    setErr('');
    setMsg('');
    try {
      let loc: { lat: number; lng: number; address: string } | null = null;
      let locNote = '';
      setPhase('locating');
      try {
        const pos = await readPosition();
        const address = await addressFor(pos.lat, pos.lng);
        loc = { lat: pos.lat, lng: pos.lng, address };
      } catch (e: any) {
        const why = e && e.message ? e.message : 'Location is unavailable';
        if (REQUIRE_LOCATION) throw new Error(why + '. Please allow location access and hold the button again.');
        locNote = ' (saved without location: ' + why + ')';
      }
      setPhase('saving');
      await api('/attendance/' + k, { method: 'POST', body: JSON.stringify(loc ? { location: loc } : {}) });
      setMsg((k === 'clock-in' ? 'You are checked in. Have a great day!' : 'You are checked out. See you next time!') + locNote);
      await loadToday();
    } catch (e: any) {
      setErr(e && e.message ? e.message : 'Failed');
    } finally {
      busyRef.current = false;
      setPhase('idle');
    }
  };

  const startHold = () => {
    if (busyRef.current || timerRef.current || isDone) return;
    setErr('');
    setMsg('');
    startRef.current = Date.now();
    setHolding(true);
    setElapsed(0);
    const k = kind;
    timerRef.current = setInterval(() => {
      const e = Date.now() - startRef.current;
      if (e >= HOLD_MS) {
        cancelHold();
        punch(k);
      } else {
        setElapsed(e);
      }
    }, 40);
  };

  const recentTouch = () => Date.now() - touchAtRef.current < 1000;
  const onTouchStart = () => { touchAtRef.current = Date.now(); startHold(); };
  const onTouchEnd = () => { touchAtRef.current = Date.now(); cancelHold(); };
  const onMouseDown = (e: { button: number }) => { if (e.button !== 0 || recentTouch()) return; startHold(); };
  const onMouseUp = () => { if (recentTouch()) return; cancelHold(); };
  const onKeyDown = (e: { key: string; repeat: boolean; preventDefault: () => void }) => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) startHold(); }
  };
  const onKeyUp = () => cancelHold();

  if (allowed === null || allowed === false) return null;

  if (!today) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 md:p-6 mb-6">
        <p className={loadErr ? 'text-red-400 text-sm' : 'text-slate-400 text-sm'}>{loadErr || 'Loading attendance...'}</p>
      </div>
    );
  }

  let statusText = 'Not checked in';
  let statusCls = 'bg-slate-600/30 text-slate-300';
  if (isOpen) { statusText = 'Working since ' + formatTime(att.clockIn); statusCls = 'bg-green-500/20 text-green-400'; }
  if (isDone) { statusText = 'Day completed'; statusCls = 'bg-blue-500/20 text-blue-400'; }

  let elapsedMin = 0;
  if (isOpen) elapsedMin = Math.max(0, Math.floor((now.getTime() - new Date(att.clockIn).getTime()) / 60000));
  if (isDone) elapsedMin = att.workedMinutes || 0;

  const pct = Math.min(100, (elapsed / HOLD_MS) * 100);
  const secs = Math.max(1, Math.ceil((HOLD_MS - elapsed) / 1000));
  let label = isDone ? 'Completed for today' : kind === 'clock-in' ? 'Hold 3s to Check In' : 'Hold 3s to Check Out';
  if (holding) label = 'Hold ' + secs + 's...';
  if (phase === 'locating') label = 'Getting your location...';
  if (phase === 'saving') label = 'Saving...';

  const btnColor = isDone
    ? 'bg-slate-700'
    : kind === 'clock-in'
      ? 'bg-green-600 hover:bg-green-500'
      : 'bg-red-600 hover:bg-red-500';

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-2xl p-4 md:p-6 mb-6">
      <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
        <div>
          <h3 className="text-lg md:text-xl font-semibold">{'\u23F0'} Check-In / Check-Out</h3>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            {now.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} - {now.toLocaleTimeString()}
          </p>
          {today.settings && (
            <p className="text-xs text-slate-500 mt-1">
              {today.settings.shiftName ? today.settings.shiftName + ' - ' : ''}Office hours {today.settings.workStartTime} - {today.settings.workEndTime} (grace {today.settings.gracePeriodMinutes} min)
            </p>
          )}
          {today.holiday && <p className="text-xs text-blue-400 mt-1">Holiday: {today.holiday}</p>}
          {today.isWeeklyOff && <p className="text-xs text-blue-400 mt-1">Today is your weekly off day.</p>}
        </div>
        <span className={'px-3 py-1.5 rounded-full text-xs md:text-sm font-semibold ' + statusCls}>{statusText}</span>
      </div>

      {err && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-3 text-sm">{err}</div>}
      {msg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-3 text-sm">{msg}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <div className="bg-slate-900 rounded-xl p-4">
          <p className="text-xs text-slate-400">Check In</p>
          <p className="text-xl font-semibold">{att ? formatTime(att.clockIn) : '-'}</p>
          {att && att.isLate && <p className="text-xs text-yellow-400">Late by {att.lateMinutes} min</p>}
          {att && <LocationLine text={att.clockInLocation} lat={att.clockInLat} lng={att.clockInLng} />}
        </div>
        <div className="bg-slate-900 rounded-xl p-4">
          <p className="text-xs text-slate-400">Check Out</p>
          <p className="text-xl font-semibold">{att && att.clockOut ? formatTime(att.clockOut) : '-'}</p>
          {att && att.clockOut && <LocationLine text={att.clockOutLocation} lat={att.clockOutLat} lng={att.clockOutLng} />}
        </div>
        <div className="bg-slate-900 rounded-xl p-4">
          <p className="text-xs text-slate-400">{isOpen ? 'Working time' : 'Worked'}</p>
          <p className="text-xl font-semibold">{att ? formatMinutes(elapsedMin) : '-'}</p>
        </div>
      </div>

      <button
        type="button"
        disabled={isDone || phase !== 'idle'}
        onMouseDown={onMouseDown}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={cancelHold}
        onContextMenu={(e) => e.preventDefault()}
        className={'relative w-full overflow-hidden rounded-2xl py-5 text-lg md:text-xl font-bold text-white select-none transition-colors disabled:opacity-70 ' + btnColor}
        style={{ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
      >
        <span className="absolute inset-y-0 left-0 bg-white/25" style={{ width: pct + '%' }} />
        <span className="relative">{label}</span>
      </button>
      {!isDone && (
        <p className="text-xs text-slate-500 mt-3 text-center">
          Press and hold the button for 3 seconds. Your current location is saved with the punch.
        </p>
      )}
    </div>
  );
}
