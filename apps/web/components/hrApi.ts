export const API_URL = '/api';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

export async function api(path: string, options: any = {}): Promise<any> {
  const token = getToken();
  if (!token) {
    window.location.href = '/login';
    throw new Error('Not logged in');
  }
  const res = await fetch(API_URL + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
      ...(options.headers || {}),
    },
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch (e) {
    data = null;
  }
  if (!res.ok) {
    const msg = data && data.message
      ? (Array.isArray(data.message) ? data.message.join(', ') : data.message)
      : 'Request failed (' + res.status + ')';
    throw new Error(msg);
  }
  return data;
}

export function hasPermission(perms: any, key: string): boolean {
  return perms === 'ALL' || (Array.isArray(perms) && perms.includes(key));
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function todayString(): string {
  const d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}

export function currentMonthString(): string {
  return todayString().slice(0, 7);
}

export function formatTime(iso: any): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatMinutes(m: any): string {
  const n = Number(m || 0);
  if (!n) return '-';
  return Math.floor(n / 60) + 'h ' + (n % 60) + 'm';
}

export const STATUS_STYLES: Record<string, string> = {
  PRESENT: 'bg-green-500/20 text-green-400',
  LATE: 'bg-yellow-500/20 text-yellow-400',
  ABSENT: 'bg-red-500/20 text-red-400',
  ON_LEAVE: 'bg-blue-500/20 text-blue-400',
  UNPAID_LEAVE: 'bg-purple-500/20 text-purple-400',
  HOLIDAY: 'bg-slate-500/20 text-slate-300',
  WEEKLY_OFF: 'bg-slate-500/20 text-slate-300',
  PENDING: 'bg-slate-600/20 text-slate-400',
  EXEMPT: 'bg-green-500/20 text-green-400',
};

export const STATUS_LABELS: Record<string, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  ABSENT: 'Absent',
  ON_LEAVE: 'On Leave',
  UNPAID_LEAVE: 'Unpaid Leave',
  HOLIDAY: 'Holiday',
  WEEKLY_OFF: 'Weekly Off',
  PENDING: '-',
  EXEMPT: 'Exempt',
};

export async function openPayslip(id: string, download: boolean, filename?: string): Promise<void> {
  const token = getToken();
  if (!token) {
    window.location.href = '/login';
    return;
  }
  const res = await fetch(API_URL + '/payroll/' + id + '/download', {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!res.ok) {
    alert('Could not load the salary slip');
    return;
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  if (download) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'salary-slip.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } else {
    window.open(url, '_blank');
  }
}

export async function downloadBlob(path: string, filename: string): Promise<void> {
  const token = getToken();
  if (!token) {
    window.location.href = '/login';
    return;
  }
  const res = await fetch(API_URL + path, { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) {
    let m = 'Download failed';
    try {
      const j = await res.json();
      if (j && j.message) m = Array.isArray(j.message) ? j.message.join(', ') : j.message;
    } catch (e) {
      // ignore
    }
    alert(m);
    return;
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function loadBlobUrl(path: string): Promise<string | null> {
  const token = getToken();
  if (!token) return null;
  const res = await fetch(API_URL + path, { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) return null;
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}