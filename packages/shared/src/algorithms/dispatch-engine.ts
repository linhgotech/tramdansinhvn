import { VIETNAM_GEO_BOUNDS } from '../constants/provinces.js';

export const WAVE_DISPATCH_CONFIG = {
  WAVE_1_RADIUS_M: 2000,
  WAVE_1_DURATION_SEC: 15,
  WAVE_1_LIMIT: 5,
  WAVE_2_RADIUS_M: 5000,
  WAVE_2_DURATION_SEC: 15,
  WAVE_2_LIMIT: 8,
  TOTAL_TIMEOUT_SEC: 30,
  MIN_BIDS_BEFORE_WAVE_2: 2,
  MAX_VISIBLE_BIDS: 3,
  FALLBACK_PROVIDER_LIMIT: 3,
} as const;

export function isWithinVietnamBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= VIETNAM_GEO_BOUNDS.minLat &&
    lat <= VIETNAM_GEO_BOUNDS.maxLat &&
    lng >= VIETNAM_GEO_BOUNDS.minLng &&
    lng <= VIETNAM_GEO_BOUNDS.maxLng
  );
}

/**
 * Great-circle Haversine distance in meters.
 */
export function haversineMeters(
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
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export interface DispatchScoreInput {
  distanceMeters: number;
  maxRadiusMeters: number;
  trustScore: number; // 0..100
  acceptanceRate: number; // 0..1
  medianEtaMin: number; // e.g. 5..30
  isPreferredProvider?: boolean;
}

/**
 * V3.0 Wave Dispatch Score Formula:
 * DispatchScore = 0.40 * DistanceScore + 0.30 * (trust_score / 100) + 0.20 * acceptance_rate + 0.10 * SpeedScore
 * Contextual Memory: preferred_provider_id gets +0.50 priority boost so they are always reached first in Wave 1.
 */
export function computeDispatchScore(input: DispatchScoreInput): number {
  const maxR = Math.max(500, input.maxRadiusMeters);
  const distanceScore = Math.max(0, Math.min(1, 1 - input.distanceMeters / maxR));
  const trustNormalized = Math.max(0, Math.min(1, input.trustScore / 100));
  const acceptanceNormalized = Math.max(0, Math.min(1, input.acceptanceRate));
  const speedScore = Math.max(0, Math.min(1, 1 - (Math.max(5, input.medianEtaMin) - 5) / 25));

  const baseScore =
    0.4 * distanceScore +
    0.3 * trustNormalized +
    0.2 * acceptanceNormalized +
    0.1 * speedScore;

  const preferredBonus = input.isPreferredProvider ? 0.5 : 0;
  return Number((baseScore + preferredBonus).toFixed(4));
}

export interface PriceShieldEvaluation {
  isWithinShield: boolean;
  relation: 'within' | 'below' | 'above';
  badgeLabel: string;
}

/**
 * Evaluates a provider's quoted price against the local Price Shield range.
 */
export function evaluatePriceShield(
  quotedPriceVnd: number,
  shieldMinVnd: number,
  shieldMaxVnd: number,
): PriceShieldEvaluation {
  if (quotedPriceVnd <= shieldMaxVnd && quotedPriceVnd >= shieldMinVnd) {
    return {
      isWithinShield: true,
      relation: 'within',
      badgeLabel: 'Đúng chuẩn Khiên Giá',
    };
  }
  if (quotedPriceVnd < shieldMinVnd) {
    return {
      isWithinShield: true,
      relation: 'below',
      badgeLabel: 'Tốt hơn Khiên Giá',
    };
  }
  return {
    isWithinShield: false,
    relation: 'above',
    badgeLabel: 'Cao hơn khung chuẩn',
  };
}

export interface ProviderMetricsInput {
  isVerified: boolean;
  cccdVerified: boolean;
  ratings: number[]; // 1..5
  dishonestPriceCount: number;
  acceptedJobs: number;
  totalBidsSent: number;
  etaSamplesMin: number[];
}

export interface ProviderMetricsResult {
  trustScore: number;
  acceptanceRate: number;
  medianEtaMin: number;
}

/**
 * Recalculates provider trust_score (0..100), acceptance_rate (0..1), and median_eta_min
 * matching SQL RPC `tramds_recalculate_provider_metrics`.
 */
export function recalculateProviderMetrics(
  input: ProviderMetricsInput,
): ProviderMetricsResult {
  const baseVerified = (input.isVerified ? 30 : 12) + (input.cccdVerified ? 10 : 0);

  // Bayesian smoothed rating contribution (0..40)
  const priorWeight = 3;
  const priorAvg = 4.3;
  const ratingSum = input.ratings.reduce((acc, r) => acc + Math.max(1, Math.min(5, r)), 0);
  const smoothedRating = (ratingSum + priorWeight * priorAvg) / (input.ratings.length + priorWeight);
  const ratingPoints = ((smoothedRating - 1) / 4) * 40;

  // Acceptance rate (0..1) -> up to 20 points
  const acceptanceRate =
    input.totalBidsSent > 0
      ? Math.max(0.15, Math.min(1, Number((input.acceptedJobs / input.totalBidsSent).toFixed(3))))
      : 0.85;
  const acceptancePoints = acceptanceRate * 20;

  // Severe penalty for price dishonesty (-18 per confirmed incident, max -54)
  const penalty = Math.min(54, Math.max(0, input.dishonestPriceCount) * 18);

  const trustScore = Math.max(
    0,
    Math.min(100, Math.round(baseVerified + ratingPoints + acceptancePoints - penalty)),
  );

  let medianEtaMin = 12;
  if (input.etaSamplesMin.length > 0) {
    const sorted = [...input.etaSamplesMin].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medianEtaMin =
      sorted.length % 2 === 1
        ? sorted[mid]!
        : Math.round(((sorted[mid - 1] ?? 10) + (sorted[mid] ?? 12)) / 2);
  }

  return {
    trustScore,
    acceptanceRate,
    medianEtaMin: Math.max(3, Math.min(60, medianEtaMin)),
  };
}

/**
 * Generates 3 smart 1-tap price suggestions inside the Price Shield for Partners (no keyboard needed).
 */
export function buildQuickPricePresets(shieldMinVnd: number, shieldMaxVnd: number): number[] {
  const min = Math.max(20_000, Math.round(shieldMinVnd / 10_000) * 10_000);
  const max = Math.max(min + 20_000, Math.round(shieldMaxVnd / 10_000) * 10_000);
  const mid = Math.round((min + max) / 2 / 10_000) * 10_000;
  return Array.from(new Set([min, mid, max]));
}
