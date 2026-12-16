import {
  SERVICE_BY_ID,
  type IncidentPublicRecord,
  type ProviderPublicRecord,
  type ServiceCategoryMeta,
  type UtilityScheduleRecord,
} from '@tram-dan-sinh/shared';
import type { WardWithProvince } from './fallback-data';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://tramdansinh.vn').replace(/\/$/, '');

/**
 * Safely serializes JSON-LD preventing script breakout XSS (`</script>`).
 */
export function safeJsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildWardHandbookJsonLd(params: {
  ward: WardWithProvince;
  incidents: IncidentPublicRecord[];
  providers: ProviderPublicRecord[];
  schedules: UtilityScheduleRecord[];
}) {
  const { ward, incidents, providers, schedules } = params;
  const pageUrl = `${SITE_URL}/dia-phuong/${ward.province_slug}/${ward.slug}`;
  const legacyText =
    ward.legacy_names.length > 0
      ? ward.legacy_names.join(', ')
      : `các đơn vị hành chính trước sáp nhập tại ${ward.province_name}`;

  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Địa phương (34 tỉnh)', item: `${SITE_URL}/dia-phuong` },
      { '@type': 'ListItem', position: 3, name: ward.province_name, item: `${SITE_URL}/dia-phuong#${ward.province_slug}` },
      { '@type': 'ListItem', position: 4, name: ward.name, item: pageUrl },
    ],
  };

  const faqPage = {
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `${ward.name}, ${ward.province_name} được sáp nhập từ những phường/xã cũ nào?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `${ward.name} (${ward.province_name}) gắn với quy đổi từ: ${legacyText}. ${ward.merger_note ?? ''}`,
        },
      },
      {
        '@type': 'Question',
        name: `Hôm nay ${ward.name}, ${ward.province_name} có điểm ngập triều cường nào không?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text:
            incidents.length > 0
              ? `Radar Trạm Dân Sinh đang ghi nhận ${incidents.length} điểm cảnh báo quanh ${ward.name}, bao gồm: ${incidents
                  .slice(0, 3)
                  .map((i) => i.title)
                  .join('; ')}.`
              : `Hiện chưa ghi nhận điểm ngập sâu nào được báo quanh ${ward.name}. Dữ liệu được cập nhật thời gian thực từ cộng đồng và cảm biến IoT.`,
        },
      },
      {
        '@type': 'Question',
        name: `Xem lịch cắt điện, cắt nước và giờ đỉnh triều cường tại ${ward.name} ở đâu?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Trang Sổ Tay Phường Số ${ward.name} trên tramdansinh.vn tổng hợp lịch đỉnh triều cường, lịch bảo trì điện lực EVN và cấp nước địa phương cập nhật liên tục.`,
        },
      },
      {
        '@type': 'Question',
        name: `Gọi thợ sửa chữa hoặc cứu hộ xe ngập quanh ${ward.name} giá bao nhiêu?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Các tổ thợ xác thực trong bán kính 3km quanh ${ward.name} niêm yết công khai khung giá từ 50.000đ – 350.000đ tùy hạng mục và chỉ cho phép đánh giá từ người đã gọi thực tế.`,
        },
      },
    ],
  };

  const latestAlert = schedules[0];
  const specialAnnouncement = latestAlert
    ? {
        '@type': 'SpecialAnnouncement',
        name: `${latestAlert.title} — ${ward.name}, ${ward.province_name}`,
        text: `${latestAlert.affected_area}. ${latestAlert.notes ?? ''}`,
        category: 'https://www.wikidata.org/wiki/Q8068',
        datePosted: latestAlert.start_time,
        expires: latestAlert.end_time,
        spatialCoverage: {
          '@type': 'AdministrativeArea',
          name: `${ward.name}, ${ward.province_name}`,
        },
      }
    : null;

  // IMPORTANT SECURITY RULE: NEVER output plaintext `telephone` in JSON-LD to prevent scraping!
  const localBusinesses = {
    '@type': 'ItemList',
    name: `Thợ uy tín & cứu hộ 3km quanh ${ward.name}`,
    itemListElement: providers.slice(0, 6).map((p, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': SERVICE_BY_ID[p.service_category].schemaOrgType,
        name: p.display_name,
        url: `${SITE_URL}/tho-uy-tin/${SERVICE_BY_ID[p.service_category].slug}/${ward.province_slug}/${ward.slug}`,
        priceRange: `${p.price_min.toLocaleString('vi-VN')}₫ - ${p.price_max.toLocaleString('vi-VN')}₫`,
        address: {
          '@type': 'PostalAddress',
          streetAddress: p.address_text,
          addressLocality: ward.province_name,
          addressCountry: 'VN',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: p.lat,
          longitude: p.lng,
        },
        ...(p.reviews_count > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: p.rating_avg,
                reviewCount: p.reviews_count,
              },
            }
          : {}),
      },
    })),
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [breadcrumb, faqPage, localBusinesses, ...(specialAnnouncement ? [specialAnnouncement] : [])],
  };
}

export function buildServiceWardJsonLd(params: {
  service: ServiceCategoryMeta;
  ward: WardWithProvince;
  providers: ProviderPublicRecord[];
}) {
  const { service, ward, providers } = params;
  const pageUrl = `${SITE_URL}/tho-uy-tin/${service.slug}/${ward.province_slug}/${ward.slug}`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name: ward.name, item: `${SITE_URL}/dia-phuong/${ward.province_slug}/${ward.slug}` },
          { '@type': 'ListItem', position: 3, name: service.label, item: pageUrl },
        ],
      },
      {
        '@type': 'ItemList',
        name: `${service.label} uy tín tại ${ward.name}, ${ward.province_name}`,
        itemListElement: providers.slice(0, 10).map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': service.schemaOrgType,
            name: p.display_name,
            priceRange: `${p.price_min.toLocaleString('vi-VN')}₫ - ${p.price_max.toLocaleString('vi-VN')}₫`,
            areaServed: `${ward.name}, ${ward.province_name}`,
            address: {
              '@type': 'PostalAddress',
              streetAddress: p.address_text,
              addressLocality: ward.province_name,
              addressCountry: 'VN',
            },
            ...(p.reviews_count > 0
              ? {
                  aggregateRating: {
                    '@type': 'AggregateRating',
                    ratingValue: p.rating_avg,
                    reviewCount: p.reviews_count,
                  },
                }
              : {}),
          },
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `Giá gọi ${service.label.toLowerCase()} tại ${ward.name}, ${ward.province_name} bao nhiêu?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Khung giá phổ biến của nhóm ${service.label} quanh ${ward.name} từ ${service.typicalPriceRange}, được thợ niêm yết công khai trước khi thực hiện.`,
            },
          },
          {
            '@type': 'Question',
            name: `Làm sao tránh bị chặt chém khi gọi thợ quanh ${ward.name}?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Trạm Dân Sinh hiển thị khung giá minh bạch, khoảng cách GPS thực và cơ chế Verified Call-to-Review — chỉ người đã gọi mới có thể chấm sao và xác nhận giá thực trả.`,
            },
          },
        ],
      },
    ],
  };
}
