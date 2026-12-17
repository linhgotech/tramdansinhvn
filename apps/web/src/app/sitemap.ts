import type { MetadataRoute } from 'next';
import { DISPATCH_CATEGORIES, VIETNAM_34_PROVINCES } from '@tram-dan-sinh/shared';
import { getSiteUrl } from '@/lib/seo-jsonld';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: siteUrl, lastModified: now, changeFrequency: 'daily', priority: 1 },
  ];

  // Lean high-conversion SEO landing pages: /goi-tho/[category]/[province]
  for (const prov of VIETNAM_34_PROVINCES) {
    for (const cat of DISPATCH_CATEGORIES) {
      entries.push({
        url: `${siteUrl}/goi-tho/${cat.slug}/${prov.slug}`,
        lastModified: now,
        changeFrequency: prov.isPhase1Launch ? 'daily' : 'weekly',
        priority: prov.isPhase1Launch ? 0.9 : 0.7,
      });
    }
  }

  return entries;
}
