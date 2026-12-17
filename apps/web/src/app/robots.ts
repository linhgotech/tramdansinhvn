import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo-jsonld';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/goi-tho/'],
        disallow: ['/admin', '/admin/', '/partner', '/partner/', '/api/', '/dispatch/'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
