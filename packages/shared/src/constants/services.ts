export const SERVICE_CATEGORY_IDS = [
  'flood_rescue',
  'plumbing_electrical',
  'ac_repair',
  'locksmith',
  'drain_septic',
  'gas_water_delivery',
  'home_waterproofing',
  'night_pharmacy',
] as const;

export type ServiceCategoryId = (typeof SERVICE_CATEGORY_IDS)[number];

export interface ServiceCategoryMeta {
  id: ServiceCategoryId;
  slug: string;
  label: string;
  shortLabel: string;
  description: string;
  schemaOrgType: string;
  typicalPriceRange: string;
  emergencyPriority: number;
  iconKey: string;
}

export const SERVICE_CATEGORIES: readonly ServiceCategoryMeta[] = [
  {
    id: 'flood_rescue',
    slug: 'cuu-ho-xe-ngap',
    label: 'Cứu hộ xe ngập / Bể bánh',
    shortLabel: 'Cứu hộ xe',
    description: 'Cứu hộ xe máy chết máy ngập nước, vá vỏ lưu động, kích bình, kéo xe ô tô thủy kích 24/7.',
    schemaOrgType: 'AutoRepair',
    typicalPriceRange: '50.000đ - 250.000đ',
    emergencyPriority: 1,
    iconKey: 'wrench',
  },
  {
    id: 'plumbing_electrical',
    slug: 'tho-dien-nuoc',
    label: 'Thợ điện nước dân dụng',
    shortLabel: 'Điện nước',
    description: 'Xử lý chập điện mùa mưa, nhảy CB, rò rỉ đường ống, hỏng máy bơm nước gia đình.',
    schemaOrgType: 'Electrician',
    typicalPriceRange: '100.000đ - 350.000đ',
    emergencyPriority: 2,
    iconKey: 'zap',
  },
  {
    id: 'ac_repair',
    slug: 'sua-dien-lanh',
    label: 'Sửa điện lạnh / Máy lạnh',
    shortLabel: 'Điện lạnh',
    description: 'Vệ sinh máy lạnh, nạp gas, sửa tủ lạnh, máy giặt tại nhà có báo giá trước.',
    schemaOrgType: 'HVACBusiness',
    typicalPriceRange: '150.000đ - 450.000đ',
    emergencyPriority: 5,
    iconKey: 'snowflake',
  },
  {
    id: 'locksmith',
    slug: 'tho-khoa-24h',
    label: 'Thợ khóa khẩn cấp 24/7',
    shortLabel: 'Thợ khóa',
    description: 'Mở khóa nhà, khóa cửa cuốn, làm chìa Smartkey xe máy tận nơi trong 15 phút.',
    schemaOrgType: 'Locksmith',
    typicalPriceRange: '80.000đ - 300.000đ',
    emergencyPriority: 3,
    iconKey: 'key',
  },
  {
    id: 'drain_septic',
    slug: 'thong-cong-hut-ham-cau',
    label: 'Thông cống / Hút hầm cầu',
    shortLabel: 'Thông cống',
    description: 'Thông nghẹt cống thoát nước sau triều cường, hút hầm cầu báo giá minh bạch theo khối.',
    schemaOrgType: 'Plumber',
    typicalPriceRange: '200.000đ - 800.000đ',
    emergencyPriority: 4,
    iconKey: 'droplets',
  },
  {
    id: 'gas_water_delivery',
    slug: 'giao-gas-nuoc-uong',
    label: 'Giao gas / Nước uống tận nhà',
    shortLabel: 'Gas & Nước',
    description: 'Đổi bình gas chính hãng kiểm tra rò rỉ an toàn, giao nước tinh khiết bình 20L nhanh.',
    schemaOrgType: 'LocalBusiness',
    typicalPriceRange: '20.000đ - 450.000đ',
    emergencyPriority: 6,
    iconKey: 'flame',
  },
  {
    id: 'home_waterproofing',
    slug: 'sua-nha-chong-dot',
    label: 'Sửa nhà / Chống dột / Nâng nền',
    shortLabel: 'Chống dột',
    description: 'Chống dột mái tôn mùa mưa, chống thấm sân thượng, làm gờ chắn nước triều cường.',
    schemaOrgType: 'HomeAndConstructionBusiness',
    typicalPriceRange: '300.000đ - 2.500.000đ',
    emergencyPriority: 7,
    iconKey: 'home',
  },
  {
    id: 'night_pharmacy',
    slug: 'nha-thuoc-truc-dem',
    label: 'Nhà thuốc trực đêm / Y tế gần nhà',
    shortLabel: 'Nhà thuốc đêm',
    description: 'Nhà thuốc mở cửa khuya và trực đêm 24/7, sơ cứu cơ bản, vật tư y tế thiết yếu.',
    schemaOrgType: 'Pharmacy',
    typicalPriceRange: 'Theo đơn niêm yết',
    emergencyPriority: 2,
    iconKey: 'plus-circle',
  },
] as const;

export const SERVICE_BY_ID: Record<ServiceCategoryId, ServiceCategoryMeta> =
  Object.fromEntries(SERVICE_CATEGORIES.map((s) => [s.id, s])) as Record<
    ServiceCategoryId,
    ServiceCategoryMeta
  >;

export const SERVICE_BY_SLUG: Record<string, ServiceCategoryMeta> =
  Object.fromEntries(SERVICE_CATEGORIES.map((s) => [s.slug, s]));

export const INCIDENT_CATEGORIES = [
  'flood',
  'roadwork',
  'traffic_jam',
  'power_outage',
  'water_outage',
] as const;

export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

export const INCIDENT_CATEGORY_META: Record<
  IncidentCategory,
  { label: string; shortLabel: string; colorHex: string; halfLifeMinutes: number }
> = {
  flood: {
    label: 'Điểm ngập nước',
    shortLabel: 'Ngập lụt',
    colorHex: '#EA580C',
    halfLifeMinutes: 90,
  },
  roadwork: {
    label: 'Đào đường / Rào chắn',
    shortLabel: 'Đào đường',
    colorHex: '#CA8A04',
    halfLifeMinutes: 720,
  },
  traffic_jam: {
    label: 'Kẹt xe cục bộ',
    shortLabel: 'Kẹt xe',
    colorHex: '#D97706',
    halfLifeMinutes: 35,
  },
  power_outage: {
    label: 'Mất điện cục bộ',
    shortLabel: 'Mất điện',
    colorHex: '#7C3AED',
    halfLifeMinutes: 180,
  },
  water_outage: {
    label: 'Mất nước / Nước yếu',
    shortLabel: 'Mất nước',
    colorHex: '#0284C7',
    halfLifeMinutes: 180,
  },
};

export const FLOOD_SEVERITY_META = {
  1: {
    level: 1 as const,
    label: 'Mức 1 — Ngập nhẹ (<15cm)',
    shortLabel: 'Ngập nhẹ',
    advice: 'Xe máy đi chậm qua được, cẩn thận ổ gà khuất dưới nước.',
    colorHex: '#CA8A04',
    bgClass: 'bg-yellow-100 text-yellow-900 border-yellow-400',
    halfLifeMinutes: 45,
  },
  2: {
    level: 2 as const,
    label: 'Mức 2 — Ngập nửa bánh (15–35cm)',
    shortLabel: 'Ngập nửa bánh',
    advice: 'Xe tay ga dễ chết máy, nên chọn tuyến tránh hoặc di chuyển sát tim đường.',
    colorHex: '#EA580C',
    bgClass: 'bg-orange-100 text-orange-900 border-orange-500',
    halfLifeMinutes: 90,
  },
  3: {
    level: 3 as const,
    label: 'Mức 3 — Ngập sâu nguy hiểm (>35cm)',
    shortLabel: 'Ngập sâu / Cấm qua',
    advice: 'Nguy cơ thủy kích, hố ga mở và rò điện. Không cố vượt qua; gọi cứu hộ 3km nếu xe đã chết máy.',
    colorHex: '#DC2626',
    bgClass: 'bg-red-100 text-red-900 border-red-600',
    halfLifeMinutes: 150,
  },
} as const;
