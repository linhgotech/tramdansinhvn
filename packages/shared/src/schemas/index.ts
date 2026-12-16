import { z } from 'zod';
import {
  STATION_CATEGORY_IDS,
  type ClarificationQuestion,
  type StationCategoryId,
} from '../constants/categories.js';
import { VIETNAM_GEO_BOUNDS } from '../constants/provinces.js';
import type {
  AnchorMode,
  MonitoringTier,
  ReviewReportReason,
  StationStatus,
  StationTier,
  UrgencyLevel,
} from '../algorithms/trust-and-matching.js';

export const VietnamLatSchema = z
  .number()
  .min(VIETNAM_GEO_BOUNDS.minLat, 'Vĩ độ nằm ngoài lãnh thổ Việt Nam')
  .max(VIETNAM_GEO_BOUNDS.maxLat, 'Vĩ độ nằm ngoài lãnh thổ Việt Nam');

export const VietnamLngSchema = z
  .number()
  .min(VIETNAM_GEO_BOUNDS.minLng, 'Kinh độ nằm ngoài lãnh thổ Việt Nam')
  .max(VIETNAM_GEO_BOUNDS.maxLng, 'Kinh độ nằm ngoài lãnh thổ Việt Nam');

export const DeviceHashSchema = z
  .string()
  .trim()
  .min(16, 'Mã thiết bị không hợp lệ')
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Mã thiết bị chứa ký tự không hợp lệ');

export const StationCategorySchema = z.enum(STATION_CATEGORY_IDS);
export const StationTierSchema = z.enum(['verified_anchor', 'community_listed']);
export const StationStatusSchema = z.enum(['active', 'monitoring', 'suspended']);
export const MonitoringTierSchema = z.enum(['hot', 'stable', 'cold']);
export const AnchorModeSchema = z.enum(['fixed', 'on_duty_enabled']);
export const UrgencySchema = z.enum(['normal', 'urgent', 'emergency']);
export const ReviewReportReasonSchema = z.enum([
  'none',
  'overcharging',
  'unreachable',
  'scam',
  'rude',
]);
export const SourceCandidateStatusSchema = z.enum([
  'pending',
  'watching',
  'contacted',
  'approved',
  'rejected',
]);
export const AdminRoleSchema = z.enum(['root_admin', 'local_admin']);

export const VietnamesePhoneSchema = z
  .string()
  .trim()
  .regex(/^(0|\+84)[0-9]{8,10}$/, 'Số điện thoại Việt Nam không hợp lệ');

// ---- 1. Voice-First 1-Shot Resolution & Matching ----
export const VoiceResolveSchema = z
  .object({
    inputMode: z.enum(['voice_opus', 'text', 'quick_chip']).default('text'),
    audioBase64: z.string().max(700_000).optional(), // <= 500KB binary encoded in base64
    audioMimeType: z.string().max(64).optional().default('audio/webm;codecs=opus'),
    textQuery: z.string().trim().max(400).optional(),
    quickCategory: StationCategorySchema.optional(),
    lat: VietnamLatSchema,
    lng: VietnamLngSchema,
    maxRadiusMeters: z.number().int().min(500).max(20_000).optional().default(5_000),
    confirmedSlots: z.record(z.string().max(40), z.string().max(120)).optional().default({}),
    callerPhoneConfirm: z.string().trim().max(20).optional(),
    skipClarification: z.boolean().optional().default(false),
    deviceHash: DeviceHashSchema,
    turnstileToken: z.string().trim().max(2048).optional().default(''),
  })
  .refine(
    (d) => Boolean(d.audioBase64 || (d.textQuery && d.textQuery.length >= 2) || d.quickCategory),
    { message: 'Cần cung cấp ghi âm giọng nói, văn bản tìm kiếm hoặc chọn nhóm dịch vụ.' },
  );

export const VoiceIntentExtractionSchema = z.object({
  transcript: z.string().max(500),
  category: StationCategorySchema,
  urgency: UrgencySchema,
  summaryNeed: z.string().max(240),
  extractedSlots: z.record(z.string(), z.string()).default({}),
  confidence: z.number().min(0).max(1).default(0.85),
});

export const MatchStationsQuerySchema = z.object({
  lat: z.coerce.number().min(VIETNAM_GEO_BOUNDS.minLat).max(VIETNAM_GEO_BOUNDS.maxLat),
  lng: z.coerce.number().min(VIETNAM_GEO_BOUNDS.minLng).max(VIETNAM_GEO_BOUNDS.maxLng),
  category: StationCategorySchema.optional(),
  urgency: UrgencySchema.optional().default('normal'),
  maxRadiusMeters: z.coerce.number().int().min(500).max(20_000).default(5_000),
  limit: z.coerce.number().int().min(1).max(30).default(15),
});

// ---- 2. Anti-Scrape Reveal Phone, Verified Review & Claim Station ----
export const RevealPhoneSchema = z.object({
  deviceHash: DeviceHashSchema,
  turnstileToken: z.string().trim().min(4, 'Thiếu mã xác thực chống bot').max(2048),
  callerLat: VietnamLatSchema.optional(),
  callerLng: VietnamLngSchema.optional(),
});

export const CreateStationReviewSchema = z.object({
  callSessionId: z.string().uuid('Mã phiên gọi không hợp lệ'),
  reviewToken: z.string().trim().min(16).max(128),
  deviceHash: DeviceHashSchema,
  isHelpful: z.boolean(),
  answered: z.boolean().default(true),
  rating: z.number().int().min(1).max(5).default(5),
  reportReason: ReviewReportReasonSchema.default('none'),
  comment: z.string().trim().max(400).optional().default(''),
});

export const CreateStationClaimSchema = z.object({
  claimantName: z.string().trim().min(2, 'Vui lòng nhập họ tên chủ cơ sở').max(120),
  claimantPhone: VietnamesePhoneSchema,
  proofNote: z.string().trim().min(6, 'Vui lòng mô tả ngắn địa chỉ/bảng hiệu để xác minh').max(400),
  deviceHash: DeviceHashSchema,
});

// ---- 3. Partner On-Duty Toggle & Webhook ----
export const PartnerToggleOnDutySchema = z.object({
  isOnDuty: z.boolean(),
  note: z.string().trim().max(160).optional(),
});

export const PartnerWebhookToggleSchema = z.object({
  stationId: z.string().uuid(),
  isOnDuty: z.boolean(),
  channel: z.enum(['zalo', 'telegram', 'web']).default('zalo'),
  actorId: z.string().trim().min(2).max(100),
});

// ---- 4. Admin & Root Admin Schemas ----
export const AdminParseImportSchema = z.object({
  rawText: z.string().trim().min(10, 'Nội dung dán vào quá ngắn').max(4000),
  sourceUrl: z.string().url().max(500).optional().or(z.literal('')),
  provinceSlug: z.string().trim().min(2).max(80).default('can-tho'),
  hintCategory: StationCategorySchema.optional(),
});

export const AdminUpdateCandidateSchema = z.object({
  status: SourceCandidateStatusSchema,
  adminNotes: z.string().trim().max(600).optional(),
  feedbackPositiveCount: z.number().int().min(0).max(10000).optional(),
  feedbackNegativeCount: z.number().int().min(0).max(10000).optional(),
});

export const AdminPromoteCandidateSchema = z.object({
  displayName: z.string().trim().min(3).max(160),
  category: StationCategorySchema,
  tier: StationTierSchema.default('verified_anchor'),
  anchorMode: AnchorModeSchema.default('on_duty_enabled'),
  lat: VietnamLatSchema,
  lng: VietnamLngSchema,
  addressText: z.string().trim().min(4).max(240),
  serviceRadiusMeters: z.number().int().min(500).max(20_000).default(4_000),
  isLateNight: z.boolean().default(false),
  isOnDuty: z.boolean().default(true),
  priceMin: z.number().int().min(0).max(50_000_000).default(50_000),
  priceMax: z.number().int().min(0).max(50_000_000).default(250_000),
  priceNote: z.string().trim().max(240).optional().default(''),
  plainPhone: VietnamesePhoneSchema.optional(),
  operatingHoursLabel: z.string().trim().max(80).optional().default('07:00 - 22:00'),
});

export const AdminUpdateStationAnchorSchema = z.object({
  lat: VietnamLatSchema.optional(),
  lng: VietnamLngSchema.optional(),
  serviceRadiusMeters: z.number().int().min(500).max(20_000).optional(),
  tier: StationTierSchema.optional(),
  status: StationStatusSchema.optional(),
  anchorMode: AnchorModeSchema.optional(),
  isLateNight: z.boolean().optional(),
  isOnDuty: z.boolean().optional(),
  priceMin: z.number().int().min(0).max(50_000_000).optional(),
  priceMax: z.number().int().min(0).max(50_000_000).optional(),
  operatingHoursLabel: z.string().trim().max(80).optional(),
});

export const AdminCreateDemandTaskSchema = z.object({
  category: StationCategorySchema,
  provinceSlug: z.string().trim().min(2).max(80).default('can-tho'),
  wardName: z.string().trim().min(2).max(120),
  lat: VietnamLatSchema,
  lng: VietnamLngSchema,
  note: z.string().trim().max(400),
});

export const RootAdminUpsertProfileSchema = z.object({
  email: z.string().email(),
  fullName: z.string().trim().min(2).max(120),
  role: AdminRoleSchema,
  assignedProvinceSlugs: z.array(z.string().min(2).max(80)).default(['can-tho']),
  isActive: z.boolean().default(true),
});

// ---- Domain / API Response TypeScript Interfaces ----

export interface WardRecord {
  id: string;
  province_id: string;
  code: string;
  slug: string;
  name: string;
  ward_type: string;
  legacy_names: string[];
  legacy_district: string | null;
  merger_note: string | null;
  center_lat: number;
  center_lng: number;
}

export interface StationPublicRecord {
  id: string;
  slug: string;
  display_name: string;
  category: StationCategoryId;
  tier: StationTier;
  status: StationStatus;
  trust_score: number;
  monitoring_tier: MonitoringTier;
  anchor_mode: AnchorMode;
  is_on_duty: boolean;
  lat: number;
  lng: number;
  address_text: string;
  service_radius_m: number;
  operating_hours: { label: string; open?: string; close?: string };
  is_late_night: boolean;
  price_min: number;
  price_max: number;
  price_note: string | null;
  phone_masked: string;
  source_origin: string;
  reviews_count: number;
  helpful_rate: number;
  distance_meters?: number;
  match_rank_score?: number;
  last_verified_at: string | null;
}

export interface VoiceResolveResponse {
  status: 'matched' | 'needs_clarification';
  aiEngine: 'gemini_flash' | 'regional_nlp_fallback' | 'quick_chip';
  transcript: string;
  category: StationCategoryId;
  urgency: UrgencyLevel;
  summaryNeed: string;
  extractedSlots: Record<string, string>;
  clarificationQuestions: ClarificationQuestion[];
  stations: StationPublicRecord[];
  tier1Count: number;
  tier2Count: number;
  unmetDemandLogged: boolean;
}

export interface RevealPhoneResponse {
  stationId: string;
  displayName: string;
  phone: string;
  telUri: string;
  zaloUri: string;
  callSessionId: string;
  reviewToken: string;
  reviewExpiresAt: string;
}

export interface StationReviewRecord {
  id: string;
  station_id: string;
  is_helpful: boolean;
  answered: boolean;
  rating: number;
  report_reason: ReviewReportReason;
  comment: string;
  created_at: string;
}

export interface SourceCandidateRecord {
  id: string;
  display_name: string;
  category: StationCategoryId;
  province_slug: string;
  address_text: string;
  lat: number;
  lng: number;
  phone_masked: string;
  source_type: 'osm_overpass' | 'admin_quick_import' | 'demand_gap_task';
  source_url: string | null;
  raw_excerpt: string;
  feedback_positive_count: number;
  feedback_negative_count: number;
  ai_feedback_summary: string;
  status: 'pending' | 'watching' | 'contacted' | 'approved' | 'rejected';
  admin_notes: string;
  created_at: string;
}

export interface DemandGapHotspotRecord {
  id: string;
  province_slug: string;
  ward_name: string;
  category: StationCategoryId;
  demand_count: number;
  latest_need: string;
  center_lat: number;
  center_lng: number;
  last_seen_at: string;
}

export interface AdminProfileRecord {
  user_id: string;
  email: string;
  full_name: string;
  role: 'root_admin' | 'local_admin';
  assigned_province_slugs: string[];
  is_active: boolean;
}

export type VoiceResolveInput = z.infer<typeof VoiceResolveSchema>;
export type VoiceIntentExtraction = z.infer<typeof VoiceIntentExtractionSchema>;
export type MatchStationsQuery = z.infer<typeof MatchStationsQuerySchema>;
export type RevealPhoneInput = z.infer<typeof RevealPhoneSchema>;
export type CreateStationReviewInput = z.infer<typeof CreateStationReviewSchema>;
export type CreateStationClaimInput = z.infer<typeof CreateStationClaimSchema>;
export type AdminParseImportInput = z.infer<typeof AdminParseImportSchema>;
export type AdminUpdateCandidateInput = z.infer<typeof AdminUpdateCandidateSchema>;
export type AdminPromoteCandidateInput = z.infer<typeof AdminPromoteCandidateSchema>;
export type AdminUpdateStationAnchorInput = z.infer<typeof AdminUpdateStationAnchorSchema>;
export type PartnerToggleOnDutyInput = z.infer<typeof PartnerToggleOnDutySchema>;
export type PartnerWebhookToggleInput = z.infer<typeof PartnerWebhookToggleSchema>;
export type RootAdminUpsertProfileInput = z.infer<typeof RootAdminUpsertProfileSchema>;
