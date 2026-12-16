import {
  CATEGORY_BY_ID,
  DEFAULT_SITE_URL,
  type StationCategoryMeta,
  type StationPublicRecord,
} from '@tram-dan-sinh/shared';
import type { WardWithProvince } from './fallback-data';

export function getSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL ?? DEFAULT_SITE_URL)
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
  if (!raw) return DEFAULT_SITE_URL;
  const candidate =
    raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
  try {
    return new URL(candidate).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/**
 * Safely serializes JSON-LD escaping `<` to prevent script-tag XSS breakout.
 */
export function safeJsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildWardSeoJsonLd(params: {
  ward: WardWithProvince;
  stations: StationPublicRecord[];
}) {
  const site = getSiteUrl();
  const { ward, stations } = params;
  const pageUrl = `${site}/dia-phuong/${ward.province_slug}/${ward.slug}`;
  const legacyText = ward.legacy_names.join(', ');

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: site },
          { '@type': 'ListItem', position: 2, name: 'Địa phương', item: `${site}/dia-phuong` },
          { '@type': 'ListItem', position: 3, name: ward.province_name, item: `${site}/dia-phuong#${ward.province_slug}` },
          { '@type': 'ListItem', position: 4, name: ward.name, item: pageUrl },
        ],
      },
      {
        '@type': 'Service',
        name: `Mạng lưới Trạm Neo Dân Sinh tại ${ward.name}, ${ward.province_name}`,
        serviceType: 'Hyper-local emergency & daily utility directory',
        areaServed: `${ward.name}, ${ward.province_name}`,
        provider: { '@type': 'Organization', name: 'Trạm Dân Sinh', url: site },
      },
      {
        '@type': 'ItemList',
        name: `Trạm Neo Uy Tín 2 Tầng quanh ${ward.name}`,
        itemListElement: stations.slice(0, 8).map((s, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': CATEGORY_BY_ID[s.category].schemaOrgType,
            name: s.display_name,
            priceRange: `${s.price_min.toLocaleString('vi-VN')}₫ - ${s.price_max.toLocaleString('vi-VN')}₫`,
            address: {
              '@type': 'PostalAddress',
              streetAddress: s.address_text,
              addressLocality: ward.province_name,
              addressCountry: 'VN',
            },
            geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng },
            // Zero-Trust & Decree 13/2023: NEVER expose plaintext telephone in JSON-LD!
          },
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `${ward.name}, ${ward.province_name} được quy đổi từ những phường/xã cũ nào?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `${ward.name} gắn với địa bàn trước sáp nhập: ${legacyText}. ${ward.merger_note ?? ''}`,
            },
          },
          {
            '@type': 'Question',
            name: `Làm sao tìm nhanh cứu hộ xe, thợ điện nước hoặc nhà thuốc mở khuya tại ${ward.name}?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Mở ${site}, nhấn giữ nút Micro và nói tự nhiên bằng giọng địa phương. Hệ thống tự định vị GPS và khớp Trạm Neo xác thực đang trực chiến gần ${ward.name} nhất.`,
            },
          },
        ],
      },
    ],
  };
}

export function buildCategoryWardSeoJsonLd(params: {
  category: StationCategoryMeta;
  ward: WardWithProvince;
  stations: StationPublicRecord[];
}) {
  const site = getSiteUrl();
  const { category, ward, stations } = params;
  const pageUrl = `${site}/dich-vu/${category.slug}/${ward.province_slug}/${ward.slug}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: site },
          { '@type': 'ListItem', position: 2, name: ward.name, item: `${site}/dia-phuong/${ward.province_slug}/${ward.slug}` },
          { '@type': 'ListItem', position: 3, name: category.label, item: pageUrl },
        ],
      },
      {
        '@type': 'Service',
        name: `${category.label} tại ${ward.name}, ${ward.province_name}`,
        description: category.description,
        areaServed: `${ward.name}, ${ward.province_name}`,
        serviceType: category.label,
      },
      {
        '@type': 'ItemList',
        name: `Top ${category.label} gần ${ward.name}`,
        itemListElement: stations.slice(0, 10).map((s, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': category.schemaOrgType,
            name: s.display_name,
            priceRange: `${s.price_min.toLocaleString('vi-VN')}₫ - ${s.price_max.toLocaleString('vi-VN')}₫`,
            address: {
              '@type': 'PostalAddress',
              streetAddress: s.address_text,
              addressLocality: ward.province_name,
              addressCountry: 'VN',
            },
          },
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `Giá gọi ${category.label.toLowerCase()} tại ${ward.name}, ${ward.province_name} khoảng bao nhiêu?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Khung giá phổ biến của nhóm ${category.label} tại ${ward.name} từ ${category.typicalPriceRange}. Trạm Tầng 1 niêm yết rõ ràng và có đánh giá xác thực sau cuộc gọi.`,
            },
          },
        ],
      },
    ],
  };
}
