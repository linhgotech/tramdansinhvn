import type { MetadataRoute } from 'next';
import { STATION_CATEGORIES, VIETNAM_34_PROVINCES } from '@tram-dan-sinh/shared';
import { getIndexedWardsForProvince } from '@/lib/server-data';
import { getSiteUrl } from '@/lib/seo-jsonld';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getSiteUrl();
  const now = new Date();
  const canThoWards = await getIndexedWardsForProvince('can-tho');

  const core: MetadataRoute.Sitemap = [
    { url: site, lastModified: now, changeFrequency: 'always', priority: 1.0 },
    { url: `${site}/dia-phuong`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
  ];

  const wardUrls: MetadataRoute.Sitemap = canThoWards.map((w) => ({
    url: `${site}/dia-phuong/${w.province_slug}/${w.slug}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.9,
  }));

  const categoryUrls: MetadataRoute.Sitemap = canThoWards.flatMap((w) =>
    STATION_CATEGORIES.map((c) => ({
      url: `${site}/dich-vu/${c.slug}/${w.province_slug}/${w.slug}`,
      lastModified: now,
      changeFrequency: 'daily' as const,
      priority: 0.85,
    })),
  );

  const provinceAnchors: MetadataRoute.Sitemap = VIETNAM_34_PROVINCES.filter(
    (p) => p.slug !== 'can-tho',
  ).map((p) => ({
    url: `${site}/dia-phuong/${p.slug}/phuong-trung-tam`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.6,
  }));

  return [...core, ...wardUrls, ...categoryUrls, ...provinceAnchors];
}
