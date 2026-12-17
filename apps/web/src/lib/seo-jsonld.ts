import type { DispatchCategoryMeta, ProvinceSeedMeta } from '@tram-dan-sinh/shared';

const FALLBACK_SITE_URL = 'https://tramdansinh.mapz.vn';

export function getSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL ?? '').trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!raw) return FALLBACK_SITE_URL;
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Fallback safely
  }
  return FALLBACK_SITE_URL;
}

export function safeJsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/**
 * Lean V3.0 JSON-LD for /goi-tho/[category]/[province]
 * Includes BreadcrumbList, Service, LocalBusiness (strictly NO "telephone" field!).
 */
export function buildLeanSeoJsonLd(params: {
  category: DispatchCategoryMeta;
  province: ProvinceSeedMeta;
}) {
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/goi-tho/${params.category.slug}/${params.province.slug}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trạm Dân Sinh', item: siteUrl },
          {
            '@type': 'ListItem',
            position: 2,
            name: `${params.category.label} tại ${params.province.name}`,
            item: pageUrl,
          },
        ],
      },
      {
        '@type': 'Service',
        name: `${params.category.label} phát sóng ngược 30 giây tại ${params.province.name}`,
        description: params.category.description,
        areaServed: {
          '@type': 'City',
          name: params.province.name,
        },
        provider: {
          '@type': 'LocalBusiness',
          name: `Mạng lưới Trạm Dân Sinh — ${params.province.name}`,
          url: pageUrl,
          priceRange: `${params.category.defaultShieldMinVnd.toLocaleString('vi-VN')}đ – ${params.category.defaultShieldMaxVnd.toLocaleString('vi-VN')}đ`,
          address: {
            '@type': 'PostalAddress',
            addressLocality: params.province.name,
            addressCountry: 'VN',
          },
        },
      },
    ],
  };
}
