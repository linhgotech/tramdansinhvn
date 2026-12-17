import { z } from 'zod';
import {
  DISPATCH_CATEGORY_IDS,
  VOICE_AUDIO_LIMITS,
  type DispatchCategoryId,
} from '../constants/categories.js';

export const UserRoleSchema = z.enum(['citizen', 'provider', 'local_admin', 'root_admin']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const ProviderTypeSchema = z.enum(['fixed_anchor', 'micro_pro']);
export type ProviderType = z.infer<typeof ProviderTypeSchema>;

export const DispatchUrgencySchema = z.enum(['normal', 'urgent', 'emergency']);
export type DispatchUrgency = z.infer<typeof DispatchUrgencySchema>;

export const DispatchStatusSchema = z.enum([
  'draft',
  'broadcasting_wave_1',
  'broadcasting_wave_2',
  'matched',
  'in_progress',
  'completed',
  'fallback',
  'expired',
  'cancelled',
]);
export type DispatchStatus = z.infer<typeof DispatchStatusSchema>;

export const BidStatusSchema = z.enum(['pending', 'accepted', 'rejected', 'expired']);
export type BidStatus = z.infer<typeof BidStatusSchema>;

export const DisputeTypeSchema = z.enum(['bot_block', 'price_dispute', 'spam_report']);
export type DisputeType = z.infer<typeof DisputeTypeSchema>;

export const DisputeStatusSchema = z.enum(['open', 'investigating', 'resolved']);
export type DisputeStatus = z.infer<typeof DisputeStatusSchema>;

export const DispatchCategorySchema = z.enum(DISPATCH_CATEGORY_IDS);

export const GeoPointSchema = z.object({
  lat: z.number().min(8.18).max(23.4),
  lng: z.number().min(102.14).max(109.5),
});

/* ---------------- Voice Dispatch Request / Response ---------------- */

export const VoiceDispatchRequestSchema = z
  .object({
    inputMode: z.enum(['voice_opus', 'text', 'quick_chip']).default('text'),
    audioBase64: z.string().max(700_000).optional(),
    audioMimeType: z
      .enum(['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'])
      .optional(),
    textQuery: z.string().trim().max(400).optional(),
    quickCategory: DispatchCategorySchema.optional(),
    lat: z.number().min(8.18).max(23.4),
    lng: z.number().min(102.14).max(109.5),
    provinceCode: z.string().trim().min(2).max(12).default('CT'),
    deviceHash: z.string().trim().min(8).max(128),
    preferredProviderId: z.string().uuid().optional(),
    turnstileToken: z.string().trim().min(1).max(2048).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.inputMode === 'voice_opus') {
      if (!val.audioBase64 || val.audioBase64.length < 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Đoạn ghi âm quá ngắn hoặc không có tiếng nói (VAD).',
          path: ['audioBase64'],
        });
      } else {
        const estimatedBytes = Math.ceil((val.audioBase64.length * 3) / 4);
        if (estimatedBytes > VOICE_AUDIO_LIMITS.MAX_AUDIO_BYTES) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'File âm thanh vượt giới hạn 500KB.',
            path: ['audioBase64'],
          });
        }
      }
    } else if (val.inputMode === 'text' && (!val.textQuery || val.textQuery.length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Vui lòng mô tả ngắn gọn sự cố hoặc chọn nút nhanh.',
        path: ['textQuery'],
      });
    } else if (val.inputMode === 'quick_chip' && !val.quickCategory) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Thiếu nhóm nhu cầu khẩn cấp.',
        path: ['quickCategory'],
      });
    }
  });

export type VoiceDispatchRequest = z.infer<typeof VoiceDispatchRequestSchema>;

export const GeminiVoiceSignalSchema = z.object({
  category: DispatchCategorySchema,
  urgency: DispatchUrgencySchema,
  cleanSummary: z.string().min(2).max(220),
  recallPreviousProvider: z.boolean().default(false),
  transcript: z.string().min(1).max(400),
});
export type GeminiVoiceSignal = z.infer<typeof GeminiVoiceSignalSchema>;

/* ---------------- Bids, Accept Lock & Review ---------------- */

export const SubmitBidRequestSchema = z.object({
  providerId: z.string().uuid(),
  quotedPriceVnd: z.number().int().min(10_000).max(50_000_000),
  etaMinutes: z.number().int().min(2).max(120),
  note: z.string().trim().max(160).default(''),
});
export type SubmitBidRequest = z.infer<typeof SubmitBidRequestSchema>;

export const AcceptBidRequestSchema = z.object({
  bidId: z.string().uuid(),
  deviceHash: z.string().trim().min(8).max(128),
  turnstileToken: z.string().trim().max(2048).optional(),
});
export type AcceptBidRequest = z.infer<typeof AcceptBidRequestSchema>;

export const ExpandWaveRequestSchema = z.object({
  deviceHash: z.string().trim().min(8).max(128),
  forceFallback: z.boolean().default(false),
});
export type ExpandWaveRequest = z.infer<typeof ExpandWaveRequestSchema>;

export const SubmitDispatchReviewSchema = z.object({
  deviceHash: z.string().trim().min(8).max(128),
  rating: z.number().int().min(1).max(5),
  isPriceHonest: z.boolean().default(true),
  quickTags: z.array(z.string().trim().max(40)).max(5).default([]),
  disputeNote: z.string().trim().max(300).optional(),
});
export type SubmitDispatchReview = z.infer<typeof SubmitDispatchReviewSchema>;

/* ---------------- Partner Duty & Micro-Pro Registration ---------------- */

export const PartnerDutyToggleSchema = z.object({
  providerId: z.string().uuid(),
  isOnDuty: z.boolean(),
  lat: z.number().min(8.18).max(23.4).optional(),
  lng: z.number().min(102.14).max(109.5).optional(),
});
export type PartnerDutyToggle = z.infer<typeof PartnerDutyToggleSchema>;

export const RegisterMicroProSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  providerType: ProviderTypeSchema.default('micro_pro'),
  categories: z.array(DispatchCategorySchema).min(1).max(6),
  plainPhone: z.string().trim().regex(/^0[0-9]{8,10}$/, 'Số điện thoại Việt Nam không hợp lệ'),
  addressText: z.string().trim().min(4).max(220),
  provinceCode: z.string().trim().min(2).max(12).default('CT'),
  lat: z.number().min(8.18).max(23.4),
  lng: z.number().min(102.14).max(109.5),
  serviceRadiusMeters: z.number().int().min(500).max(15_000).default(3000),
  cccdLast4: z.string().trim().regex(/^[0-9]{4}$/, 'Nhập 4 số cuối CCCD để Admin đối chiếu').optional(),
});
export type RegisterMicroProRequest = z.infer<typeof RegisterMicroProSchema>;

/* ---------------- Admin Control Center Schemas ---------------- */

export const AdminVerifyProviderSchema = z.object({
  isVerified: z.boolean(),
  verifyCccd: z.boolean().default(true),
  serviceRadiusMeters: z.number().int().min(500).max(15_000).optional(),
  lat: z.number().min(8.18).max(23.4).optional(),
  lng: z.number().min(102.14).max(109.5).optional(),
});
export type AdminVerifyProviderRequest = z.infer<typeof AdminVerifyProviderSchema>;

export const AdminUpsertPriceShieldSchema = z.object({
  id: z.string().uuid().optional(),
  provinceCode: z.string().trim().min(2).max(12),
  category: DispatchCategorySchema,
  serviceLabel: z.string().trim().min(2).max(140),
  minPriceVnd: z.number().int().min(10_000).max(50_000_000),
  maxPriceVnd: z.number().int().min(10_000).max(50_000_000),
  unitLabel: z.string().trim().min(2).max(80),
});
export type AdminUpsertPriceShieldRequest = z.infer<typeof AdminUpsertPriceShieldSchema>;

export const AdminResolveDisputeSchema = z.object({
  status: DisputeStatusSchema,
  resolutionNote: z.string().trim().max(300).optional(),
});
export type AdminResolveDisputeRequest = z.infer<typeof AdminResolveDisputeSchema>;

/* ---------------- Shared Public / Domain Record Types ---------------- */

export interface ProviderPublicRecord {
  id: string;
  display_name: string;
  provider_type: ProviderType;
  categories: DispatchCategoryId[];
  province_code: string;
  address_text: string;
  lat: number;
  lng: number;
  service_radius_m: number;
  is_on_duty: boolean;
  is_verified: boolean;
  cccd_verified_at: string | null;
  trust_score: number;
  acceptance_rate: number;
  median_eta_min: number;
  phone_masked: string;
  jobs_completed_nearby: number;
  distance_meters?: number;
  dispatch_score?: number;
  last_heartbeat_at: string;
}

export interface PriceShieldRecord {
  id: string;
  province_code: string;
  category: DispatchCategoryId;
  service_label: string;
  min_price_vnd: number;
  max_price_vnd: number;
  unit_label: string;
  updated_at: string;
}

export interface DispatchBidRecord {
  id: string;
  dispatch_id: string;
  provider_id: string;
  provider_name: string;
  provider_type: ProviderType;
  provider_trust_score: number;
  provider_jobs_nearby: number;
  provider_verified: boolean;
  distance_meters: number;
  quoted_price_vnd: number;
  eta_minutes: number;
  note: string;
  is_within_shield: boolean;
  status: BidStatus;
  created_at: string;
}

export interface DispatchRecord {
  id: string;
  device_hash: string;
  lat: number;
  lng: number;
  province_code: string;
  category: DispatchCategoryId;
  urgency: DispatchUrgency;
  clean_summary: string;
  price_shield_min: number;
  price_shield_max: number;
  current_wave: 1 | 2 | 3;
  status: DispatchStatus;
  preferred_provider_id: string | null;
  matched_provider_id: string | null;
  matched_bid_id: string | null;
  expires_at: string;
  created_at: string;
  bids: DispatchBidRecord[];
  wave_notified_count?: number;
  fallback_providers?: ProviderPublicRecord[];
}

export interface AcceptBidRevealResponse {
  dispatchId: string;
  bidId: string;
  status: 'matched';
  provider: {
    id: string;
    displayName: string;
    providerType: ProviderType;
    trustScore: number;
    lat: number;
    lng: number;
    addressText: string;
    phoneMasked: string;
    revealedPhone: string;
    telUri: string;
    zaloUri: string;
  };
  quotedPriceVnd: number;
  etaMinutes: number;
  isWithinShield: boolean;
}

export interface DemandGapRecord {
  id: string;
  dispatch_id: string | null;
  lat: number;
  lng: number;
  province_code: string;
  category: DispatchCategoryId;
  raw_need: string;
  resolved: boolean;
  created_at: string;
}

export interface SecurityDisputeRecord {
  id: string;
  type: DisputeType;
  dispatch_id: string | null;
  provider_id: string | null;
  provider_name?: string | null;
  device_hash: string | null;
  details: Record<string, unknown>;
  status: DisputeStatus;
  created_at: string;
}

export interface AdminBentoDashboardPayload {
  kpis: {
    dispatchesToday: number;
    dispatchesWoWPercent: number;
    matchedUnder30sRate: number;
    matchedUnder30sWoWPercent: number;
    providersOnDuty: number;
    providersTotal: number;
    verifiedProviders: number;
    openDisputes: number;
    openDemandGaps: number;
    botBlocks24h: number;
  };
  trendSeries: Array<{
    label: string;
    wave1Rate: number;
    wave2Rate: number;
    shieldHonestRate: number;
  }>;
  waveBreakdown: Array<{
    label: string;
    wave1: number;
    wave2: number;
    fallback: number;
  }>;
  recentDispatches: DispatchRecord[];
  providers: ProviderPublicRecord[];
  priceShields: PriceShieldRecord[];
  disputes: SecurityDisputeRecord[];
  demandGaps: DemandGapRecord[];
}
