export const STATION_CATEGORY_IDS = [
  'vehicle_rescue',
  'electrical_ac',
  'lock_drain',
  'night_pharmacy',
  'gas_water_essentials',
  'late_night_food_services',
] as const;

export type StationCategoryId = (typeof STATION_CATEGORY_IDS)[number];

export interface ClarificationQuestion {
  slotKey: string;
  question: string;
  options: string[];
  allowCustomText?: boolean;
}

export interface StationCategoryMeta {
  id: StationCategoryId;
  slug: string;
  label: string;
  shortLabel: string;
  description: string;
  schemaOrgType: string;
  typicalPriceRange: string;
  voicePromptExample: string;
  requiresDispatchSlotCheck: boolean;
  defaultRadiusMeters: number;
  iconKey: string;
}

export const STATION_CATEGORIES: readonly StationCategoryMeta[] = [
  {
    id: 'vehicle_rescue',
    slug: 'cuu-ho-sua-xe',
    label: 'Cứu hộ & Sửa xe',
    shortLabel: 'Cứu hộ xe',
    description:
      'Vá vỏ lưu động, sửa xe chết máy ngập nước, kích bình ắc quy, cứu hộ xe máy & ô tô 24/7 quanh bạn.',
    schemaOrgType: 'AutoRepair',
    typicalPriceRange: '50.000đ - 250.000đ',
    voicePromptExample: 'Xe máy tôi bể bánh gần đường Mậu Thân',
    requiresDispatchSlotCheck: true,
    defaultRadiusMeters: 5000,
    iconKey: 'wrench',
  },
  {
    id: 'electrical_ac',
    slug: 'dien-nuoc-dien-lanh',
    label: 'Điện nước & Điện lạnh',
    shortLabel: 'Điện nước/Lạnh',
    description:
      'Sửa chập điện, nhảy CB, rò rỉ ống nước, máy bơm, vệ sinh & sửa máy lạnh, tủ lạnh báo giá trước.',
    schemaOrgType: 'Electrician',
    typicalPriceRange: '100.000đ - 450.000đ',
    voicePromptExample: 'Nhà tôi bị nhảy CB mất điện ở Ninh Kiều',
    requiresDispatchSlotCheck: true,
    defaultRadiusMeters: 5000,
    iconKey: 'zap',
  },
  {
    id: 'lock_drain',
    slug: 'tho-khoa-thong-cong',
    label: 'Thợ khóa & Thông cống',
    shortLabel: 'Khóa & Cống',
    description:
      'Mở khóa cửa, làm chìa Smartkey xe máy tận nơi 15 phút; thông nghẹt cống, hút hầm cầu không đục phá.',
    schemaOrgType: 'Locksmith',
    typicalPriceRange: '80.000đ - 650.000đ',
    voicePromptExample: 'Tôi bị kẹt khóa cửa nhà cần thợ gấp',
    requiresDispatchSlotCheck: true,
    defaultRadiusMeters: 5000,
    iconKey: 'key',
  },
  {
    id: 'night_pharmacy',
    slug: 'nha-thuoc-truc-dem',
    label: 'Nhà thuốc trực đêm & Y tế',
    shortLabel: 'Nhà thuốc đêm',
    description:
      'Nhà thuốc mở cửa khuya và trực dược sĩ 24/7, thuốc hạ sốt, cảm mưa, vật tư sơ cứu y tế gần nhà.',
    schemaOrgType: 'Pharmacy',
    typicalPriceRange: 'Theo đơn niêm yết',
    voicePromptExample: 'Tìm nhà thuốc tây còn mở khuya gần Bến Ninh Kiều',
    requiresDispatchSlotCheck: false,
    defaultRadiusMeters: 4000,
    iconKey: 'pill',
  },
  {
    id: 'gas_water_essentials',
    slug: 'giao-gas-nuoc-thiet-yeu',
    label: 'Giao gas, nước & Thiết yếu',
    shortLabel: 'Gas & Nước',
    description:
      'Đổi bình gas chính hãng kiểm tra van dây an toàn, giao nước uống bình 20L, đá sạch & nhu yếu phẩm nhanh.',
    schemaOrgType: 'LocalBusiness',
    typicalPriceRange: '25.000đ - 450.000đ',
    voicePromptExample: 'Giao cho tôi 2 bình nước uống 20L ở Hưng Phú',
    requiresDispatchSlotCheck: false,
    defaultRadiusMeters: 4000,
    iconKey: 'flame',
  },
  {
    id: 'late_night_food_services',
    slug: 'an-uong-dich-vu-mo-khuya',
    label: 'Ăn uống & Dịch vụ mở khuya',
    shortLabel: 'Ăn đêm & Khuya',
    description:
      'Quán ăn khuya, cháo nóng, tạp hóa 24h, trạm sạc/rửa xe và các tiện ích dân sinh mở cửa sau 22 giờ.',
    schemaOrgType: 'FoodEstablishment',
    typicalPriceRange: '25.000đ - 150.000đ',
    voicePromptExample: 'Quán ăn nóng hoặc tạp hóa nào còn mở khuya gần đây?',
    requiresDispatchSlotCheck: false,
    defaultRadiusMeters: 4000,
    iconKey: 'moon',
  },
] as const;

export const CATEGORY_BY_ID: Record<StationCategoryId, StationCategoryMeta> =
  Object.fromEntries(STATION_CATEGORIES.map((c) => [c.id, c])) as Record<
    StationCategoryId,
    StationCategoryMeta
  >;

export const CATEGORY_BY_SLUG: Record<string, StationCategoryMeta> =
  Object.fromEntries(STATION_CATEGORIES.map((c) => [c.slug, c]));
