import { MetadataRoute } from "next";
import { envSiteUrl } from "../lib/siteUrl";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = envSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/login", "/careers/"],
      disallow: ["/dashboard/", "/admin/", "/super-admin/", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
