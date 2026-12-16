import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo-jsonld';

export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/dia-phuong', '/dia-phuong/', '/dich-vu/'],
        disallow: ['/admin', '/admin/', '/partner', '/partner/', '/api/', '/_next/'],
      },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
