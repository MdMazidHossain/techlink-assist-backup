'use client';
import { useEffect, useState } from 'react';

interface SLAInfo {
  deadline: string;
  slaMinutes: number;
  remainingMinutes: number;
  isBreached: boolean;
  percentage: number;
}

export default function SLATimer({ sla, status }: { sla: SLAInfo; status: string }) {
  const [remaining, setRemaining] = useState(sla.remainingMinutes);
  const [isBreached, setIsBreached] = useState(sla.isBreached);

  useEffect(() => {
    // If ticket is resolved/closed, don't countdown
    if (status === 'RESOLVED' || status === 'CLOSED') return;

    const interval = setInterval(() => {
      setRemaining((prev) => {
        const newValue = prev - 1;
        if (newValue <= 0) setIsBreached(true);
        return newValue;
      });
    }, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [status]);

  if (status === 'RESOLVED' || status === 'CLOSED') {
    return (
      <div className="flex items-center gap-2 px-3 py-2 bg-green-500/20 border border-green-500/50 rounded-lg">
        <span className="text-green-400 text-sm font-semibold">✅ SLA Met</span>
      </div>
    );
  }

  const formatTime = (minutes: number) => {
    if (minutes < 0) {
      const absMin = Math.abs(minutes);
      const h = Math.floor(absMin / 60);
      const m = absMin % 60;
      return h > 0 ? `${h}h ${m}m overdue` : `${m}m overdue`;
    }
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h >= 24) {
      const d = Math.floor(h / 24);
      return `${d}d ${h % 24}h left`;
    }
    return h > 0 ? `${h}h ${m}m left` : `${m}m left`;
  };

  const percentage = Math.max(0, Math.min(100, ((sla.slaMinutes - remaining) / sla.slaMinutes) * 100));
  const isWarning = remaining < sla.slaMinutes * 0.2 && !isBreached;

  const color = isBreached ? 'red' : isWarning ? 'yellow' : 'green';
  const colorClasses: any = {
    red: 'bg-red-500/20 border-red-500/50 text-red-400',
    yellow: 'bg-yellow-500/20 border-yellow-500/50 text-yellow-400',
    green: 'bg-green-500/20 border-green-500/50 text-green-400',
  };

  const barColor = {
    red: 'bg-red-500',
    yellow: 'bg-yellow-500',
    green: 'bg-green-500',
  };

  return (
    <div className={`px-3 py-2 border rounded-lg ${colorClasses[color]}`}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-sm font-semibold">
          {isBreached ? '🚨' : isWarning ? '⚠️' : '⏰'} {formatTime(remaining)}
        </span>
        <span className="text-xs opacity-75">{Math.round(percentage)}%</span>
      </div>
      <div className="w-full bg-slate-900 rounded-full h-1.5">
        <div className={`h-1.5 rounded-full transition-all ${barColor[color]}`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}
