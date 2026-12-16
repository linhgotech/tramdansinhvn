export interface ProvinceSeedMeta {
  code: string;
  slug: string;
  name: string;
  region: 'Mekong Delta' | 'Southeast' | 'Central Highlands' | 'Central' | 'North';
  centerLat: number;
  centerLng: number;
  wardCount: number;
  isPhase1Launch: boolean;
}

export const CAN_THO_CENTER = {
  lat: 10.034185,
  lng: 105.787582,
  defaultZoom: 13.5,
  provinceSlug: 'can-tho',
} as const;

export const VIETNAM_GEO_BOUNDS = {
  minLat: 8.18,
  maxLat: 23.4,
  minLng: 102.14,
  maxLng: 109.5,
} as const;

/**
 * 34 tỉnh/thành phố và tổng 3.321 đơn vị hành chính cấp xã/phường toàn quốc.
 * Giai đoạn 1 kích hoạt trọng điểm tại TP. Cần Thơ.
 */
export const VIETNAM_34_PROVINCES: readonly ProvinceSeedMeta[] = [
  { code: 'CT', slug: 'can-tho', name: 'TP. Cần Thơ', region: 'Mekong Delta', centerLat: 10.0342, centerLng: 105.7876, wardCount: 103, isPhase1Launch: true },
  { code: 'HCM', slug: 'ho-chi-minh', name: 'TP. Hồ Chí Minh', region: 'Southeast', centerLat: 10.7769, centerLng: 106.7009, wardCount: 168, isPhase1Launch: false },
  { code: 'HN', slug: 'ha-noi', name: 'TP. Hà Nội', region: 'North', centerLat: 21.0285, centerLng: 105.8542, wardCount: 126, isPhase1Launch: false },
  { code: 'HP', slug: 'hai-phong', name: 'TP. Hải Phòng', region: 'North', centerLat: 20.8449, centerLng: 106.6881, wardCount: 114, isPhase1Launch: false },
  { code: 'DN', slug: 'da-nang', name: 'TP. Đà Nẵng', region: 'Central', centerLat: 16.0544, centerLng: 108.2022, wardCount: 94, isPhase1Launch: false },
  { code: 'HUE', slug: 'hue', name: 'TP. Huế', region: 'Central', centerLat: 16.4637, centerLng: 107.5909, wardCount: 40, isPhase1Launch: false },
  { code: 'AG', slug: 'an-giang', name: 'An Giang', region: 'Mekong Delta', centerLat: 10.5216, centerLng: 105.1259, wardCount: 102, isPhase1Launch: false },
  { code: 'CM', slug: 'ca-mau', name: 'Cà Mau', region: 'Mekong Delta', centerLat: 9.1768, centerLng: 105.1524, wardCount: 64, isPhase1Launch: false },
  { code: 'DT', slug: 'dong-thap', name: 'Đồng Tháp', region: 'Mekong Delta', centerLat: 10.4938, centerLng: 105.6882, wardCount: 102, isPhase1Launch: false },
  { code: 'VL', slug: 'vinh-long', name: 'Vĩnh Long', region: 'Mekong Delta', centerLat: 10.2537, centerLng: 105.9722, wardCount: 124, isPhase1Launch: false },
  { code: 'TN', slug: 'tay-ninh', name: 'Tây Ninh', region: 'Southeast', centerLat: 11.3352, centerLng: 106.1099, wardCount: 96, isPhase1Launch: false },
  { code: 'DNA', slug: 'dong-nai', name: 'Đồng Nai', region: 'Southeast', centerLat: 10.9574, centerLng: 106.8427, wardCount: 95, isPhase1Launch: false },
  { code: 'LD', slug: 'lam-dong', name: 'Lâm Đồng', region: 'Central Highlands', centerLat: 11.9404, centerLng: 108.4583, wardCount: 124, isPhase1Launch: false },
  { code: 'DL', slug: 'dak-lak', name: 'Đắk Lắk', region: 'Central Highlands', centerLat: 12.6667, centerLng: 108.05, wardCount: 102, isPhase1Launch: false },
  { code: 'KH', slug: 'khanh-hoa', name: 'Khánh Hòa', region: 'Central', centerLat: 12.2388, centerLng: 109.1967, wardCount: 65, isPhase1Launch: false },
  { code: 'GL', slug: 'gia-lai', name: 'Gia Lai', region: 'Central Highlands', centerLat: 13.9833, centerLng: 108.0, wardCount: 135, isPhase1Launch: false },
  { code: 'QNG', slug: 'quang-ngai', name: 'Quảng Ngãi', region: 'Central', centerLat: 15.1214, centerLng: 108.8044, wardCount: 96, isPhase1Launch: false },
  { code: 'QT', slug: 'quang-tri', name: 'Quảng Trị', region: 'Central', centerLat: 16.7403, centerLng: 107.1855, wardCount: 78, isPhase1Launch: false },
  { code: 'HT', slug: 'ha-tinh', name: 'Hà Tĩnh', region: 'Central', centerLat: 18.3559, centerLng: 105.8877, wardCount: 69, isPhase1Launch: false },
  { code: 'NA', slug: 'nghe-an', name: 'Nghệ An', region: 'Central', centerLat: 18.6796, centerLng: 105.6813, wardCount: 130, isPhase1Launch: false },
  { code: 'TH', slug: 'thanh-hoa', name: 'Thanh Hóa', region: 'Central', centerLat: 19.8067, centerLng: 105.7852, wardCount: 166, isPhase1Launch: false },
  { code: 'NB', slug: 'ninh-binh', name: 'Ninh Bình', region: 'North', centerLat: 20.2506, centerLng: 105.9745, wardCount: 129, isPhase1Launch: false },
  { code: 'HY', slug: 'hung-yen', name: 'Hưng Yên', region: 'North', centerLat: 20.6464, centerLng: 106.0511, wardCount: 104, isPhase1Launch: false },
  { code: 'BN', slug: 'bac-ninh', name: 'Bắc Ninh', region: 'North', centerLat: 21.1861, centerLng: 106.0763, wardCount: 99, isPhase1Launch: false },
  { code: 'QNI', slug: 'quang-ninh', name: 'Quảng Ninh', region: 'North', centerLat: 20.9599, centerLng: 107.0425, wardCount: 54, isPhase1Launch: false },
  { code: 'PT', slug: 'phu-tho', name: 'Phú Thọ', region: 'North', centerLat: 21.3227, centerLng: 105.4019, wardCount: 148, isPhase1Launch: false },
  { code: 'TNG', slug: 'thai-nguyen', name: 'Thái Nguyên', region: 'North', centerLat: 21.5672, centerLng: 105.8252, wardCount: 92, isPhase1Launch: false },
  { code: 'LC', slug: 'lao-cai', name: 'Lào Cai', region: 'North', centerLat: 22.4809, centerLng: 103.9755, wardCount: 99, isPhase1Launch: false },
  { code: 'TQ', slug: 'tuyen-quang', name: 'Tuyên Quang', region: 'North', centerLat: 21.8236, centerLng: 105.2142, wardCount: 124, isPhase1Launch: false },
  { code: 'LS', slug: 'lang-son', name: 'Lạng Sơn', region: 'North', centerLat: 21.8537, centerLng: 106.7615, wardCount: 65, isPhase1Launch: false },
  { code: 'CB', slug: 'cao-bang', name: 'Cao Bằng', region: 'North', centerLat: 22.6667, centerLng: 106.25, wardCount: 56, isPhase1Launch: false },
  { code: 'SL', slug: 'son-la', name: 'Sơn La', region: 'North', centerLat: 21.3256, centerLng: 103.9188, wardCount: 75, isPhase1Launch: false },
  { code: 'DB', slug: 'dien-bien', name: 'Điện Biên', region: 'North', centerLat: 21.386, centerLng: 103.023, wardCount: 45, isPhase1Launch: false },
  { code: 'LCH', slug: 'lai-chau', name: 'Lai Châu', region: 'North', centerLat: 22.3964, centerLng: 103.4582, wardCount: 38, isPhase1Launch: false },
] as const;

export const TOTAL_NATIONAL_WARDS = VIETNAM_34_PROVINCES.reduce(
  (sum, item) => sum + item.wardCount,
  0,
);

export const PROVINCE_BY_SLUG: Record<string, ProvinceSeedMeta> =
  Object.fromEntries(VIETNAM_34_PROVINCES.map((p) => [p.slug, p]));
