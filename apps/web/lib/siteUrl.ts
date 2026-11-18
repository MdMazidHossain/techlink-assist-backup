import { headers } from 'next/headers';

function clean(u: string | undefined): string {
  return String(u || '').trim().replace(/\/+$/, '');
}

function isLocal(u: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?(\/|$)/i.test(u);
}

// Public site address from NEXT_PUBLIC_SITE_URL or FRONTEND_URL (no request needed)
export function envSiteUrl(): string {
  const a = clean(process.env.NEXT_PUBLIC_SITE_URL);
  const b = clean(process.env.FRONTEND_URL);
  if (a && !isLocal(a)) return a;
  if (b && !isLocal(b)) return b;
  return a || b || 'http://localhost:3001';
}

// Same, but if the env value is missing or only localhost, use the address the visitor used
export async function getSiteUrl(): Promise<string> {
  const env = envSiteUrl();
  if (!isLocal(env)) return env;
  try {
    const h = await headers();
    const host = (h.get('x-forwarded-host') || h.get('host') || '').split(',')[0].trim();
    if (host) {
      const guess = /^(localhost|127\.0\.0\.1)/.test(host) ? 'http' : 'https';
      const proto = (h.get('x-forwarded-proto') || guess).split(',')[0].trim();
      return proto + '://' + host;
    }
  } catch {
    // ignore
  }
  return env;
}
