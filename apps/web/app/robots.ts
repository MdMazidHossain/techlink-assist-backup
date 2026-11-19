import { MetadataRoute } from "next";
import { envSiteUrl } from "../lib/siteUrl";

export default function robots(): MetadataRoute.Robots {
  const rawUrl = envSiteUrl();
  const baseUrl = /localhost|127\.0\.0\.1/i.test(rawUrl)
    ? "https://techlinkassist.work.gd"
    : rawUrl;

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/login", "/careers/"],
      disallow: ["/dashboard/", "/admin/", "/super-admin/", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
