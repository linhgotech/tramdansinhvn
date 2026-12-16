import {
  FLOOD_SEVERITY_META,
  INCIDENT_CATEGORY_META,
  type IncidentCategory,
  type ServiceCategoryId,
} from '../constants/services.js';
import { VIETNAM_GEO_BOUNDS } from '../constants/provinces.js';

export type IncidentSourceType = 'community' | 'iot_sensor' | 'official';
export type IncidentVoteType = 'confirm' | 'deny' | 'resolved';
export type SeverityLevel = 1 | 2 | 3;

export const CONFIDENCE_THRESHOLDS = {
  HIGH_TRUST: 75,
  VISIBLE_STANDARD: 40,
  MIN_VISIBLE: 25,
  MAX_SCORE: 100,
} as const;

/**
 * Computes initial confidence score C0 and default TTL (minutes) for a new incident.
 */
export function getInitialIncidentScore(
  sourceType: IncidentSourceType,
  hasPhoto: boolean,
): { baseConfidence: number; ttlMinutes: number } {
  if (sourceType === 'iot_sensor') {
    return { baseConfidence: 98, ttlMinutes: 60 };
  }
  if (sourceType === 'official') {
    return { baseConfidence: 95, ttlMinutes: 360 };
  }
  return hasPhoto
    ? { baseConfidence: 65, ttlMinutes: 120 }
    : { baseConfidence: 50, ttlMinutes: 90 };
}

/**
 * Returns the temporal half-life T_{1/2} in minutes for exponential decay.
 */
export function getHalfLifeMinutes(
  category: IncidentCategory,
  severity: SeverityLevel,
): number {
  if (category === 'flood') {
    return FLOOD_SEVERITY_META[severity].halfLifeMinutes;
  }
  return INCIDENT_CATEGORY_META[category].halfLifeMinutes;
}

/**
 * Spatial-Temporal Decay Confidence Score:
 * S(t) = S_base * 2^(-(elapsedMinutes / T_half))
 */
export function calculateDecayedConfidence(params: {
  baseConfidence: number;
  lastConfirmedAt: Date | string;
  now?: Date;
  category: IncidentCategory;
  severity: SeverityLevel;
}): number {
  const now = params.now ?? new Date();
  const lastConfirmed =
    typeof params.lastConfirmedAt === 'string'
      ? new Date(params.lastConfirmedAt)
      : params.lastConfirmedAt;

  const elapsedMs = Math.max(0, now.getTime() - lastConfirmed.getTime());
  const elapsedMinutes = elapsedMs / 60_000;
  const halfLife = getHalfLifeMinutes(params.category, params.severity);

  const decayed = params.baseConfidence * Math.pow(2, -(elapsedMinutes / halfLife));
  return Math.round(Math.max(0, Math.min(CONFIDENCE_THRESHOLDS.MAX_SCORE, decayed)) * 100) / 100;
}

/**
 * Spatial distance weight w_d based on independent voter proximity to the incident.
 */
export function getSpatialVoteWeight(distanceMeters: number | null | undefined): number {
  if (distanceMeters === null || distanceMeters === undefined || Number.isNaN(distanceMeters)) {
    return 0.15;
  }
  if (distanceMeters <= 150) return 1.0;
  if (distanceMeters <= 500) return 0.7;
  if (distanceMeters <= 2000) return 0.35;
  return 0.15;
}

/**
 * Computes the updated confidence score and incident status after an independent GPS vote.
 */
export function applyConsensusVote(params: {
  baseConfidence: number;
  lastConfirmedAt: Date | string;
  now?: Date;
  category: IncidentCategory;
  severity: SeverityLevel;
  voteType: IncidentVoteType;
  distanceMeters?: number | null;
}): {
  newConfidence: number;
  weight: number;
  nextStatus: 'active' | 'resolved' | 'expired';
  shouldExtendExpiry: boolean;
} {
  const decayed = calculateDecayedConfidence({
    baseConfidence: params.baseConfidence,
    lastConfirmedAt: params.lastConfirmedAt,
    now: params.now,
    category: params.category,
    severity: params.severity,
  });

  const weight = getSpatialVoteWeight(params.distanceMeters);
  let delta = 0;

  if (params.voteType === 'confirm') {
    delta = 18 * weight;
  } else if (params.voteType === 'resolved') {
    delta = -28 * weight;
  } else {
    delta = -24 * weight;
  }

  const newConfidence =
    Math.round(
      Math.max(0, Math.min(CONFIDENCE_THRESHOLDS.MAX_SCORE, decayed + delta)) * 100,
    ) / 100;

  let nextStatus: 'active' | 'resolved' | 'expired' = 'active';
  if (newConfidence < CONFIDENCE_THRESHOLDS.MIN_VISIBLE) {
    nextStatus = params.voteType === 'confirm' ? 'expired' : 'resolved';
  }

  return {
    newConfidence,
    weight,
    nextStatus,
    shouldExtendExpiry: params.voteType === 'confirm' && nextStatus === 'active',
  };
}

/**
 * Classifies live confidence score into display badge tiers.
 */
export function getConfidenceBadge(score: number): {
  tier: 'high' | 'standard' | 'fading' | 'hidden';
  label: string;
} {
  if (score >= CONFIDENCE_THRESHOLDS.HIGH_TRUST) {
    return { tier: 'high', label: 'Xác thực cao' };
  }
  if (score >= CONFIDENCE_THRESHOLDS.VISIBLE_STANDARD) {
    return { tier: 'standard', label: 'Đang ghi nhận' };
  }
  if (score >= CONFIDENCE_THRESHOLDS.MIN_VISIBLE) {
    return { tier: 'fading', label: 'Có thể đang rút' };
  }
  return { tier: 'hidden', label: 'Đã hết hiệu lực' };
}

/**
 * Haversine distance between two WGS-84 coordinates in meters.
 */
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

/**
 * Validates that GPS coordinates fall inside Vietnam's geographic bounding box (anti-spoofing).
 */
export function isWithinVietnamBounds(lat: number, lng: number): boolean {
  return (
    lat >= VIETNAM_GEO_BOUNDS.minLat &&
    lat <= VIETNAM_GEO_BOUNDS.maxLat &&
    lng >= VIETNAM_GEO_BOUNDS.minLng &&
    lng <= VIETNAM_GEO_BOUNDS.maxLng
  );
}

/**
 * Maps IoT ultrasonic water sensor reading (cm) to flood severity (0 = normal, 1..3 = flood).
 */
export function classifyIoTWaterSeverity(
  waterLevelCm: number,
  thresholds: { warningCm: number; dangerCm: number; criticalCm: number } = {
    warningCm: 10,
    dangerCm: 20,
    criticalCm: 35,
  },
): 0 | SeverityLevel {
  if (waterLevelCm >= thresholds.criticalCm) return 3;
  if (waterLevelCm >= thresholds.dangerCm) return 2;
  if (waterLevelCm >= thresholds.warningCm) return 1;
  return 0;
}

/**
 * Agent 3 Automated Partner Lead Scoring Engine (0..100 -> hot/warm/cold).
 */
export function computePartnerLeadScore(input: {
  leadType: 'provider' | 'station_chief';
  provinceSlug: string;
  serviceCategory?: ServiceCategoryId | null;
  hasPhysicalShop: boolean;
  yearsExperience: number;
  responseSpeedMins?: number | null;
  hasTransparentPricingNote: boolean;
}): { score: number; tier: 'hot' | 'warm' | 'cold' } {
  let score = 0;

  const urgentServices: readonly ServiceCategoryId[] = [
    'flood_rescue',
    'plumbing_electrical',
    'locksmith',
    'drain_septic',
  ];

  if (input.leadType === 'station_chief') {
    score += 30;
    if (input.provinceSlug === 'can-tho') score += 25;
    if (input.yearsExperience >= 2) score += 20;
    if (input.hasTransparentPricingNote) score += 15;
    if (input.hasPhysicalShop) score += 10;
  } else {
    if (input.serviceCategory && urgentServices.includes(input.serviceCategory)) {
      score += 25;
    } else if (input.serviceCategory) {
      score += 12;
    }
    if (input.provinceSlug === 'can-tho') score += 20;
    if (input.hasPhysicalShop) score += 20;
    if (input.yearsExperience >= 3) score += 15;
    else if (input.yearsExperience >= 1) score += 8;
    if (input.responseSpeedMins !== null && input.responseSpeedMins !== undefined && input.responseSpeedMins <= 20) {
      score += 15;
    } else if (input.responseSpeedMins !== null && input.responseSpeedMins !== undefined && input.responseSpeedMins <= 45) {
      score += 8;
    }
    if (input.hasTransparentPricingNote) score += 5;
  }

  const clamped = Math.min(100, Math.max(0, score));
  const tier = clamped >= 75 ? 'hot' : clamped >= 45 ? 'warm' : 'cold';
  return { score: clamped, tier };
}
