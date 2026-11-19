import { MetadataRoute } from "next";
import { envSiteUrl } from "../lib/siteUrl";

export default function sitemap(): MetadataRoute.Sitemap {
  const rawUrl = envSiteUrl();
  const baseUrl = /localhost|127\.0\.0\.1/i.test(rawUrl)
    ? "https://techlinkassist.work.gd"
    : rawUrl;

  return [
    { url: baseUrl, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/login`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.8 },
  ];
}
