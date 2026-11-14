export function toLocal(offsetMinutes: number, base: Date = new Date()): Date {
  return new Date(base.getTime() + offsetMinutes * 60000);
}

export function ymd(localDate: Date): string {
  return localDate.toISOString().slice(0, 10);
}

export function minutesOfDay(localDate: Date): number {
  return localDate.getUTCHours() * 60 + localDate.getUTCMinutes();
}

export function parseHM(value: string): number {
  const parts = String(value || '').split(':');
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1] || '0', 10);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
}

export function isValidMonth(m: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m || ''));
}

export function isValidDate(d: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d || ''))) return false;
  const dt = new Date(d + 'T00:00:00Z');
  return !isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === d;
}

export function isValidTime(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || ''));
}

export function daysOfMonth(month: string): string[] {
  const parts = month.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const out: string[] = [];
  for (let i = 1; i <= count; i++) {
    out.push(month + '-' + String(i).padStart(2, '0'));
  }
  return out;
}

export function weekdayOf(dateStr: string): number {
  return new Date(dateStr + 'T00:00:00Z').getUTCDay();
}