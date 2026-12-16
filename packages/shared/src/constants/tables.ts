/**
 * Canonical Supabase/PostgreSQL table names for Trạm Dân Sinh.
 * MANDATORY RULE: Every single database table MUST carry the `tramds_` prefix
 * to isolate Trạm Dân Sinh from any previous project tables in the shared Supabase DB.
 */
export const TRAMDS_TABLES = {
  PROVINCES: 'tramds_provinces',
  WARDS: 'tramds_wards',
  INCIDENTS: 'tramds_incidents',
  INCIDENT_VOTES: 'tramds_incident_votes',
  IOT_STATIONS: 'tramds_iot_stations',
  IOT_WATER_READINGS: 'tramds_iot_water_readings',
  SERVICE_PROVIDERS: 'tramds_service_providers',
  CALL_SESSIONS: 'tramds_call_sessions',
  PROVIDER_REVIEWS: 'tramds_provider_reviews',
  UTILITY_SCHEDULES: 'tramds_utility_schedules',
  PARTNER_LEADS: 'tramds_partner_leads',
} as const;

export const TRAMDS_VIEWS = {
  PUBLIC_PROVIDERS: 'tramds_public_providers',
  PUBLIC_IOT_STATIONS: 'tramds_public_iot_stations',
} as const;

export const TRAMDS_RPCS = {
  GET_NEARBY_INCIDENTS: 'get_nearby_incidents',
  GET_NEARBY_PROVIDERS: 'get_nearby_providers',
  CONFIRM_INCIDENT_WITH_DECAY: 'confirm_incident_with_decay',
  GET_EXPIRED_INCIDENT_IMAGES: 'get_expired_incident_images',
} as const;

export const TRAMDS_STORAGE = {
  INCIDENTS_BUCKET: 'tramds-incidents',
  MAX_IMAGE_BYTES: 120 * 1024, // 120KB WebP hard limit for Free Tier 1GB Storage resilience
  TTL_DAYS: 7,
} as const;

export type TramdsTableName = (typeof TRAMDS_TABLES)[keyof typeof TRAMDS_TABLES];
