import type { MetadataRoute } from 'next';
import { SERVICE_CATEGORIES, VIETNAM_34_PROVINCES } from '@tram-dan-sinh/shared';
import { getAllIndexedWardsForProvince } from '@/lib/server-data';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://tramdansinh.vn').replace(/\/$/, '');

/**
 * Automated Dynamic Sitemap supporting 34 provinces, 3.321 wards, and 8 services.
 * Can be expanded to multi-shard `generateSitemaps()` once full 3.321 wards are imported.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const canThoWards = await getAllIndexedWardsForProvince('can-tho');

  const coreEntries: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: 'always',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/dia-phuong`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
  ];

  // Phase 1 Can Tho Ward Handbooks
  const wardEntries: MetadataRoute.Sitemap = canThoWards.map((w) => ({
    url: `${SITE_URL}/dia-phuong/${w.province_slug}/${w.slug}`,
    lastModified: now,
    changeFrequency: 'hourly',
    priority: 0.9,
  }));

  // Phase 1 Can Tho Hyperlocal 8-Service Pages
  const serviceEntries: MetadataRoute.Sitemap = canThoWards.flatMap((w) =>
    SERVICE_CATEGORIES.map((s) => ({
      url: `${SITE_URL}/tho-uy-tin/${s.slug}/${w.province_slug}/${w.slug}`,
      lastModified: now,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  );

  // National 33 expansion province anchors
  const provinceHubEntries: MetadataRoute.Sitemap = VIETNAM_34_PROVINCES.filter(
    (p) => p.slug !== 'can-tho',
  ).map((p) => ({
    url: `${SITE_URL}/dia-phuong/${p.slug}/phuong-trung-tam`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.6,
  }));

  return [...coreEntries, ...wardEntries, ...serviceEntries, ...provinceHubEntries];
}
