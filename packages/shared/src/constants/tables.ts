/**
 * Canonical V2.0 Supabase/PostgreSQL table names for Trạm Dân Sinh.
 * Prefix `tramds_` guarantees clean isolation from any other project sharing the Supabase DB.
 */
export const TRAMDS_TABLES = {
  PROVINCES: 'tramds_provinces',
  WARDS: 'tramds_wards',
  ADMIN_PROFILES: 'tramds_admin_profiles',
  STATIONS: 'tramds_stations',
  SOURCE_CANDIDATES: 'tramds_source_candidates',
  STATION_CLAIMS: 'tramds_station_claims',
  VOICE_REQUESTS: 'tramds_voice_requests',
  UNMET_DEMANDS: 'tramds_unmet_demands',
  CALL_SESSIONS: 'tramds_call_sessions',
  STATION_REVIEWS: 'tramds_station_reviews',
} as const;

export const TRAMDS_RPCS = {
  MATCH_NEARBY_STATIONS: 'match_nearby_stations',
  RECALCULATE_STATION_TRUST_SCORE: 'recalculate_station_trust_score',
  GET_DEMAND_GAP_HOTSPOTS: 'get_demand_gap_hotspots',
  RUN_REPUTATION_SWEEP: 'tramds_reputation_sweep',
} as const;

export const DEFAULT_SITE_URL = 'https://tramdansinh.mapz.vn' as const;

export const VOICE_AUDIO_LIMITS = {
  MAX_AUDIO_BYTES: 500 * 1024, // 500KB ceiling (target 5-8s Opus = 25-45KB)
  MAX_DURATION_MS: 10_000,
  MIN_SPEECH_DURATION_MS: 550,
  VAD_RMS_THRESHOLD: 0.015,
} as const;

export type TramdsTableName = (typeof TRAMDS_TABLES)[keyof typeof TRAMDS_TABLES];
