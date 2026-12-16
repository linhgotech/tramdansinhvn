import {
  CATEGORY_BY_ID,
  type ClarificationQuestion,
  type StationCategoryId,
} from '../constants/categories.js';
import { VIETNAM_GEO_BOUNDS } from '../constants/provinces.js';

export type StationTier = 'verified_anchor' | 'community_listed';
export type StationStatus = 'active' | 'monitoring' | 'suspended';
export type MonitoringTier = 'hot' | 'stable' | 'cold';
export type AnchorMode = 'fixed' | 'on_duty_enabled';
export type ReviewReportReason = 'none' | 'overcharging' | 'unreachable' | 'scam' | 'rude';
export type UrgencyLevel = 'normal' | 'urgent' | 'emergency';

export interface TrustScoreInputs {
  tier: StationTier;
  helpfulReviewsCount: number;
  totalReviewsCount: number;
  answeredCount: number;
  severeReportsCount: number; // overcharging / scam (-25 each)
  minorReportsCount: number; // unreachable / rude (-12 each)
  recentBadReports14d: number;
  ageDays: number;
}

export interface TrustScoreBreakdown {
  adminVerificationPoints: number; // max 40
  userReviewPoints: number; // max 30
  pickupResponsePoints: number; // max 20
  sourceMaturityPoints: number; // max 10
  badReportPenalty: number; // max 50
  trustScore: number; // 0..100
  monitoringTier: MonitoringTier;
  recommendedStatus: 'active' | 'monitoring';
}

/**
 * V2.0 Trust Score Engine (0..100) — Mirrors PostgreSQL RPC `recalculate_station_trust_score` 1:1.
 * Formula: Admin(+40) + Reviews(+30 Bayesian) + Pickup(+20) + Maturity(+10) - BadPenalty(up to -50)
 */
export function computeStationTrustScore(input: TrustScoreInputs): TrustScoreBreakdown {
  const adminVerificationPoints = input.tier === 'verified_anchor' ? 40 : 10;

  const n = Math.max(0, input.totalReviewsCount);
  const h = Math.max(0, Math.min(n, input.helpfulReviewsCount));
  const ans = Math.max(0, Math.min(n, input.answeredCount));

  // Bayesian smoothed post-call satisfaction (neutral = 15 when 0 reviews)
  const userReviewPoints = Math.round(30 * ((h + 1.5) / (n + 3.0)) * 100) / 100;

  // Bayesian smoothed call answer rate (neutral = 13.33 when 0 reviews)
  const pickupResponsePoints = Math.round(20 * ((ans + 2.0) / (n + 3.0)) * 100) / 100;

  // Public source longevity: starts at +2, gains +1 every 15 days up to +10
  const sourceMaturityPoints = Math.min(10, 2 + Math.floor(Math.max(0, input.ageDays) / 15));

  // Bad report penalties capped at -50
  const rawPenalty =
    Math.max(0, input.severeReportsCount) * 25 + Math.max(0, input.minorReportsCount) * 12;
  const badReportPenalty = Math.min(50, rawPenalty);

  const rawTotal =
    adminVerificationPoints +
    userReviewPoints +
    pickupResponsePoints +
    sourceMaturityPoints -
    badReportPenalty;

  const trustScore = Math.round(Math.max(0, Math.min(100, rawTotal)));

  let monitoringTier: MonitoringTier = 'stable';
  if (trustScore < 60 || input.recentBadReports14d > 0 || input.ageDays < 14) {
    monitoringTier = 'hot';
  } else if (trustScore >= 85 && input.tier === 'verified_anchor' && input.ageDays >= 30) {
    monitoringTier = 'cold';
  }

  const recommendedStatus: 'active' | 'monitoring' = trustScore < 35 ? 'monitoring' : 'active';

  return {
    adminVerificationPoints,
    userReviewPoints,
    pickupResponsePoints,
    sourceMaturityPoints,
    badReportPenalty,
    trustScore,
    monitoringTier,
    recommendedStatus,
  };
}

/**
 * Multi-Factor Hyper-Local Station Matching Rank:
 * Tier 1 + On-Duty / Late-Night -> Trust Score -> Real Geodesic Distance & Service Radius.
 */
export function computeStationMatchRank(params: {
  tier: StationTier;
  isOnDuty: boolean;
  isLateNight: boolean;
  trustScore: number;
  distanceMeters: number;
  serviceRadiusMeters: number;
  urgency: UrgencyLevel;
  isNightHour?: boolean;
}): number {
  let rank = 0;
  if (params.tier === 'verified_anchor') rank += 500;
  if (params.isOnDuty) rank += 220;
  if (params.isLateNight && (params.isNightHour || params.urgency === 'emergency')) {
    rank += 90;
  }
  rank += params.trustScore * 2.5;
  rank += Math.max(0, 150 - params.distanceMeters / 40);
  if (params.distanceMeters <= params.serviceRadiusMeters) rank += 60;
  return Math.round(rank * 100) / 100;
}

/**
 * Layer-2 Anti-Bot & UX Progressive Slot-Filling Matrix:
 * - Lookup categories (pharmacy, gas/water, late-night food) return stations IMMEDIATELY (0 questions).
 * - Dispatch categories (vehicle_rescue, electrical_ac, lock_drain) ask at most 1-2 ultra-short
 *   questions ONLY when key operational slots are missing.
 */
export function evaluateProgressiveSlotFilling(params: {
  category: StationCategoryId;
  slots: Record<string, string>;
  skipClarification?: boolean;
}): { needsClarification: boolean; questions: ClarificationQuestion[] } {
  if (params.skipClarification) {
    return { needsClarification: false, questions: [] };
  }

  const meta = CATEGORY_BY_ID[params.category];
  if (!meta.requiresDispatchSlotCheck) {
    return { needsClarification: false, questions: [] };
  }

  const questions: ClarificationQuestion[] = [];
  const slots = params.slots;

  if (params.category === 'vehicle_rescue') {
    if (!slots.vehicle_type) {
      questions.push({
        slotKey: 'vehicle_type',
        question: 'Bạn đang gặp sự cố với phương tiện nào?',
        options: ['Xe máy số', 'Xe tay ga', 'Ô tô 4–7 chỗ'],
      });
    }
    if (!slots.issue_detail) {
      questions.push({
        slotKey: 'issue_detail',
        question: 'Tình trạng xe hiện tại ra sao?',
        options: ['Bể bánh / Vá vỏ', 'Chết máy / Ngập nước', 'Hết bình / Kéo xe'],
      });
    }
  } else if (params.category === 'electrical_ac') {
    if (!slots.issue_detail) {
      questions.push({
        slotKey: 'issue_detail',
        question: 'Sự cố điện nước / điện lạnh cụ thể là gì?',
        options: ['Chập điện / Nhảy CB', 'Rò ống nước / Máy bơm', 'Máy lạnh / Tủ lạnh'],
      });
    }
  } else if (params.category === 'lock_drain') {
    if (!slots.issue_detail) {
      questions.push({
        slotKey: 'issue_detail',
        question: 'Bạn cần thợ khóa hay đội thông cống?',
        options: ['Mở khóa cửa nhà / Cửa cuốn', 'Làm chìa / Smartkey xe', 'Thông cống / Hút hầm cầu'],
      });
    }
  }

  return {
    needsClarification: questions.length > 0,
    questions: questions.slice(0, 2),
  };
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function isWithinVietnamBounds(lat: number, lng: number): boolean {
  return (
    lat >= VIETNAM_GEO_BOUNDS.minLat &&
    lat <= VIETNAM_GEO_BOUNDS.maxLat &&
    lng >= VIETNAM_GEO_BOUNDS.minLng &&
    lng <= VIETNAM_GEO_BOUNDS.maxLng
  );
}
