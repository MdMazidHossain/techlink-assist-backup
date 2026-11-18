import type { MetadataRoute } from 'next';
import { getSiteUrl } from '../lib/siteUrl';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getSiteUrl();
  const now = new Date();
  return [
    { url: site + '/', lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: site + '/login', lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
  ];
}
