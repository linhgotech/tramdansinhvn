export const DISPATCH_CATEGORY_IDS = [
  'vehicle_rescue',
  'electrical_ac',
  'lock_drain',
  'night_medical',
  'gas_water_urgent',
  'home_handyman',
] as const;

export type DispatchCategoryId = (typeof DISPATCH_CATEGORY_IDS)[number];

export interface DispatchCategoryMeta {
  id: DispatchCategoryId;
  slug: string;
  label: string;
  shortLabel: string;
  description: string;
  defaultShieldMinVnd: number;
  defaultShieldMaxVnd: number;
  unitLabel: string;
  isQuickEmergency: boolean;
  quickPromptSample: string;
  keywords: readonly string[];
}

export const DISPATCH_CATEGORIES: readonly DispatchCategoryMeta[] = [
  {
    id: 'vehicle_rescue',
    slug: 'cuu-ho-sua-xe',
    label: 'Sửa & Cứu hộ xe',
    shortLabel: 'Cứu hộ xe',
    description: 'Vá vỏ lưu động, kích bình ắc quy, cứu hộ xe chết máy, thay ruột/bugi tận nơi.',
    defaultShieldMinVnd: 50_000,
    defaultShieldMaxVnd: 180_000,
    unitLabel: 'VNĐ / lượt cứu hộ nội ô',
    isQuickEmergency: true,
    quickPromptSample: 'Xe máy bể bánh cần vá vỏ lưu động gấp',
    keywords: [
      'xe', 'bể bánh', 'lủng bánh', 'thủng lốp', 'vá vỏ', 'chết máy', 'ngập nước',
      'hết bình', 'kích bình', 'cứu hộ', 'đứt dây curoa', 'tay ga', 'bugi', 'bể lốp',
    ],
  },
  {
    id: 'electrical_ac',
    slug: 'dien-nuoc-dien-lanh',
    label: 'Điện nước & Điện lạnh',
    shortLabel: 'Điện nước / Lạnh',
    description: 'Xử lý chập điện, nhảy CB, rò rỉ ống nước, bơm gas, vệ sinh & sửa máy lạnh.',
    defaultShieldMinVnd: 100_000,
    defaultShieldMaxVnd: 350_000,
    unitLabel: 'VNĐ / công kiểm tra & sửa cơ bản',
    isQuickEmergency: true,
    quickPromptSample: 'Nhà bị chập điện nhảy CB cần thợ điện kiểm tra gấp',
    keywords: [
      'điện', 'chập điện', 'nhảy cb', 'mất điện', 'ống nước', 'vỡ ống', 'bể ống',
      'máy bơm', 'máy lạnh', 'điều hòa', 'tủ lạnh', 'máy giặt', 'điện lạnh', 'rò nước',
    ],
  },
  {
    id: 'lock_drain',
    slug: 'tho-khoa-thong-cong',
    label: 'Thợ khóa & Thông cống',
    shortLabel: 'Khóa & Thông cống',
    description: 'Mở khóa cửa nhà, smartkey xe máy, thay ổ khóa, thông nghẹt bồn cầu & cống thoát.',
    defaultShieldMinVnd: 80_000,
    defaultShieldMaxVnd: 300_000,
    unitLabel: 'VNĐ / lần mở khóa hoặc thông nghẹt cơ bản',
    isQuickEmergency: true,
    quickPromptSample: 'Quên chìa khóa trong nhà cần thợ mở khóa gấp',
    keywords: [
      'khóa', 'ổ khóa', 'chìa khóa', 'smartkey', 'kẹt cửa', 'mở khóa', 'gãy chìa',
      'thông cống', 'nghẹt cống', 'bồn cầu', 'hút hầm cầu', 'tắc cống', 'thoát sàn',
    ],
  },
  {
    id: 'night_medical',
    slug: 'y-te-nha-thuoc-dem',
    label: 'Y tế & Nhà thuốc đêm',
    shortLabel: 'Y tế & Thuốc đêm',
    description: 'Nhà thuốc trực đêm, giao thuốc gấp, đo huyết áp, thay băng y tế tại nhà.',
    defaultShieldMinVnd: 30_000,
    defaultShieldMaxVnd: 250_000,
    unitLabel: 'VNĐ / đơn thuốc hoặc dịch vụ cơ bản',
    isQuickEmergency: true,
    quickPromptSample: 'Cần mua thuốc hạ sốt và băng gạc y tế gấp',
    keywords: [
      'thuốc', 'nhà thuốc', 'dược sĩ', 'hạ sốt', 'đau bụng', 'sốt', 'y tế',
      'băng gạc', 'cảm cúm', 'trực đêm', 'huyết áp', 'thay băng', 'dị ứng',
    ],
  },
  {
    id: 'gas_water_urgent',
    slug: 'giao-gas-nuoc-vat-tu',
    label: 'Giao gas, nước & Vật tư gấp',
    shortLabel: 'Gas, nước & Vật tư',
    description: 'Đổi bình gas an toàn, giao bình nước 20L, giao gấp vật tư điện nước thiết yếu.',
    defaultShieldMinVnd: 40_000,
    defaultShieldMaxVnd: 420_000,
    unitLabel: 'VNĐ / bình nước hoặc bình gas 12kg',
    isQuickEmergency: false,
    quickPromptSample: 'Cần đổi 1 bình gas 12kg giao tận nhà gấp',
    keywords: [
      'gas', 'bình gas', 'hết gas', 'nước uống', 'nước bình', '20l', 'nước đá',
      'vật tư', 'bóng đèn', 'van gas', 'giao gấp', 'giao nước',
    ],
  },
  {
    id: 'home_handyman',
    slug: 'sua-vat-quanh-nha',
    label: 'Sửa vặt & Tay nghề quanh nhà',
    shortLabel: 'Sửa vặt quanh nhà',
    description: 'Khoan treo kệ, sửa bản lề cửa, chống dột mái tôn, cắt cỏ, dọn gấp từ Micro-Pro quanh nhà.',
    defaultShieldMinVnd: 70_000,
    defaultShieldMaxVnd: 250_000,
    unitLabel: 'VNĐ / công sửa vặt tại nhà',
    isQuickEmergency: false,
    quickPromptSample: 'Cần thợ quanh nhà sửa bản lề cửa và khoan treo kệ',
    keywords: [
      'sửa vặt', 'khoan', 'treo kệ', 'bản lề', 'chống dột', 'mái tôn', 'sửa cửa',
      'lắp quạt', 'dọn nhà', 'cắt cỏ', 'quanh nhà', 'thợ vặt', 'bóng tuýp',
    ],
  },
] as const;

export const QUICK_EMERGENCY_CATEGORIES = DISPATCH_CATEGORIES.filter((c) => c.isQuickEmergency);

export const CATEGORY_BY_ID: Record<DispatchCategoryId, DispatchCategoryMeta> =
  Object.fromEntries(DISPATCH_CATEGORIES.map((c) => [c.id, c])) as Record<
    DispatchCategoryId,
    DispatchCategoryMeta
  >;

export const CATEGORY_BY_SLUG: Record<string, DispatchCategoryMeta> = Object.fromEntries(
  DISPATCH_CATEGORIES.map((c) => [c.slug, c]),
);

export const VOICE_AUDIO_LIMITS = {
  MAX_AUDIO_BYTES: 500_000,
  TARGET_OPUS_BYTES: 45_000,
  MIN_SPEECH_DURATION_MS: 450,
  MAX_DURATION_MS: 12_000,
  VAD_RMS_THRESHOLD: 0.015,
} as const;
