import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/data/portfolio";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE_CONFIG.siteUrl.replace(/\/+$/, "");
  const lastModified = new Date("2026-12-14T00:00:00.000Z");

  return [
    {
      url: `${base}/`,
      lastModified,
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
