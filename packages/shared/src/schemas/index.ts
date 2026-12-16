import { z } from 'zod';
import {
  INCIDENT_CATEGORIES,
  SERVICE_CATEGORY_IDS,
  type IncidentCategory,
  type ServiceCategoryId,
} from '../constants/services.js';
import { VIETNAM_GEO_BOUNDS } from '../constants/provinces.js';
import type { IncidentSourceType, SeverityLevel } from '../algorithms/decay.js';

export const VietnamLatSchema = z
  .number()
  .min(VIETNAM_GEO_BOUNDS.minLat, 'Vĩ độ ngoài phạm vi Việt Nam')
  .max(VIETNAM_GEO_BOUNDS.maxLat, 'Vĩ độ ngoài phạm vi Việt Nam');

export const VietnamLngSchema = z
  .number()
  .min(VIETNAM_GEO_BOUNDS.minLng, 'Kinh độ ngoài phạm vi Việt Nam')
  .max(VIETNAM_GEO_BOUNDS.maxLng, 'Kinh độ ngoài phạm vi Việt Nam');

export const DeviceHashSchema = z
  .string()
  .trim()
  .min(16, 'Mã thiết bị không hợp lệ')
  .max(128, 'Mã thiết bị quá dài')
  .regex(/^[a-zA-Z0-9_-]+$/, 'Mã thiết bị chứa ký tự không hợp lệ');

export const IncidentCategorySchema = z.enum(INCIDENT_CATEGORIES);
export const ServiceCategorySchema = z.enum(SERVICE_CATEGORY_IDS);
export const SeveritySchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export const IncidentVoteTypeSchema = z.enum(['confirm', 'deny', 'resolved']);
export const SubscriptionTierSchema = z.enum([
  'free',
  'verified_basic',
  'verified_pro',
  'hyperlocal_ads',
]);

export const NearbyIncidentsQuerySchema = z.object({
  lat: z.coerce.number().min(VIETNAM_GEO_BOUNDS.minLat).max(VIETNAM_GEO_BOUNDS.maxLat),
  lng: z.coerce.number().min(VIETNAM_GEO_BOUNDS.minLng).max(VIETNAM_GEO_BOUNDS.maxLng),
  radiusMeters: z.coerce.number().int().min(200).max(50_000).default(10_000),
  category: IncidentCategorySchema.optional(),
});

export const CreateIncidentSchema = z.object({
  category: IncidentCategorySchema,
  severity: SeveritySchema,
  title: z.string().trim().min(4, 'Vui lòng mô tả ngắn điểm sự cố').max(140),
  description: z.string().trim().max(500).optional().default(''),
  lat: VietnamLatSchema,
  lng: VietnamLngSchema,
  addressText: z.string().trim().max(200).optional().default(''),
  wardId: z.string().uuid().optional(),
  imageUrl: z
    .string()
    .url('URL ảnh không hợp lệ')
    .max(500)
    .optional()
    .nullable(),
  imagePath: z.string().trim().max(300).optional().nullable(),
  deviceHash: DeviceHashSchema,
  turnstileToken: z.string().trim().max(2048).optional(),
});

export const ConfirmIncidentSchema = z.object({
  voteType: IncidentVoteTypeSchema,
  deviceHash: DeviceHashSchema,
  voterLat: VietnamLatSchema.optional(),
  voterLng: VietnamLngSchema.optional(),
});

export const NearbyProvidersQuerySchema = z.object({
  lat: z.coerce.number().min(VIETNAM_GEO_BOUNDS.minLat).max(VIETNAM_GEO_BOUNDS.maxLat),
  lng: z.coerce.number().min(VIETNAM_GEO_BOUNDS.minLng).max(VIETNAM_GEO_BOUNDS.maxLng),
  radiusMeters: z.coerce.number().int().min(300).max(25_000).default(3_000),
  category: ServiceCategorySchema.optional(),
  verifiedOnly: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true')
    .optional()
    .default(false),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const RevealPhoneSchema = z.object({
  deviceHash: DeviceHashSchema,
  turnstileToken: z.string().trim().min(4, 'Thiếu mã xác thực chống bot').max(2048),
  callerLat: VietnamLatSchema.optional(),
  callerLng: VietnamLngSchema.optional(),
});

export const CreateReviewSchema = z.object({
  callSessionId: z.string().uuid('Mã phiên gọi không hợp lệ'),
  reviewToken: z.string().trim().min(16, 'Mã xác thực đánh giá không hợp lệ').max(128),
  deviceHash: DeviceHashSchema,
  rating: z.number().int().min(1).max(5),
  priceFairness: z.boolean(),
  arrivedOnTime: z.boolean(),
  actualPricePaid: z.number().int().min(0).max(50_000_000).optional().nullable(),
  comment: z.string().trim().min(4, 'Vui lòng nhập nhận xét ngắn').max(400),
});

export const IoTIngestSchema = z.object({
  stationCode: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[A-Z0-9_-]+$/),
  waterLevelCm: z.number().min(0).max(400),
  rainfallMmH: z.number().min(0).max(500).optional().default(0),
  batteryMv: z.number().int().min(2000).max(15000).optional().nullable(),
  signalRssi: z.number().int().min(-140).max(0).optional().nullable(),
  recordedAt: z.string().datetime().optional(),
});

export const CreatePartnerLeadSchema = z.object({
  leadType: z.enum(['provider', 'station_chief']),
  fullName: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^(0|\+84)[0-9]{8,10}$/, 'Số điện thoại Việt Nam không hợp lệ'),
  provinceSlug: z.string().trim().min(2).max(80),
  wardSlug: z.string().trim().max(100).optional().default(''),
  serviceCategory: ServiceCategorySchema.optional().nullable(),
  hasPhysicalShop: z.boolean().default(false),
  yearsExperience: z.number().int().min(0).max(60).default(1),
  responseSpeedMins: z.number().int().min(5).max(240).optional().nullable(),
  notes: z.string().trim().max(500).optional().default(''),
});

// ---- Domain / API Response TypeScript Interfaces ----

export interface ProvinceRecord {
  id: string;
  code: string;
  slug: string;
  name: string;
  region: string;
  center_lat: number;
  center_lng: number;
  ward_count: number;
  is_phase1_launch: boolean;
}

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
  flood_risk_level: 1 | 2 | 3;
  emergency_contacts: Array<{ label: string; phone: string }>;
}

export interface IncidentPublicRecord {
  id: string;
  category: IncidentCategory;
  severity: SeverityLevel;
  title: string;
  description: string;
  lat: number;
  lng: number;
  address_text: string;
  ward_id: string | null;
  image_url: string | null;
  confidence_score: number;
  live_confidence_score: number;
  confirmations_count: number;
  denials_count: number;
  status: 'active' | 'resolved' | 'expired' | 'hidden';
  source_type: IncidentSourceType;
  water_depth_cm: number | null;
  distance_meters?: number;
  last_confirmed_at: string;
  expires_at: string;
  created_at: string;
}

export interface ProviderPublicRecord {
  id: string;
  slug: string;
  display_name: string;
  owner_name: string;
  service_category: ServiceCategoryId;
  secondary_categories: ServiceCategoryId[];
  address_text: string;
  lat: number;
  lng: number;
  service_radius_km: number;
  price_min: number;
  price_max: number;
  price_unit: string;
  price_note: string | null;
  phone_masked: string;
  zalo_enabled: boolean;
  is_24_7: boolean;
  operating_hours: string;
  is_verified: boolean;
  subscription_tier: 'free' | 'verified_basic' | 'verified_pro' | 'hyperlocal_ads';
  rating_avg: number;
  reviews_count: number;
  total_calls: number;
  response_time_mins: number;
  distance_meters?: number;
}

export interface RevealPhoneResponse {
  providerId: string;
  displayName: string;
  phone: string;
  telUri: string;
  zaloUri: string | null;
  callSessionId: string;
  reviewToken: string;
  reviewExpiresAt: string;
}

export interface UtilityScheduleRecord {
  id: string;
  province_id: string;
  ward_id: string | null;
  schedule_type: 'power_outage' | 'water_outage' | 'tidal_peak';
  title: string;
  affected_area: string;
  start_time: string;
  end_time: string;
  peak_level_cm: number | null;
  source_name: string;
  source_url: string | null;
  notes: string | null;
}

export interface ProviderReviewRecord {
  id: string;
  provider_id: string;
  rating: number;
  price_fairness: boolean;
  arrived_on_time: boolean;
  actual_price_paid: number | null;
  comment: string;
  is_verified_call: boolean;
  created_at: string;
}

export type CreateIncidentInput = z.infer<typeof CreateIncidentSchema>;
export type ConfirmIncidentInput = z.infer<typeof ConfirmIncidentSchema>;
export type NearbyIncidentsQuery = z.infer<typeof NearbyIncidentsQuerySchema>;
export type NearbyProvidersQuery = z.infer<typeof NearbyProvidersQuerySchema>;
export type RevealPhoneInput = z.infer<typeof RevealPhoneSchema>;
export type CreateReviewInput = z.infer<typeof CreateReviewSchema>;
export type IoTIngestInput = z.infer<typeof IoTIngestSchema>;
export type CreatePartnerLeadInput = z.infer<typeof CreatePartnerLeadSchema>;
