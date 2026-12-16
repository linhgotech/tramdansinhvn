import type {
  ConfirmIncidentInput,
  CreateIncidentInput,
  CreatePartnerLeadInput,
  CreateReviewInput,
  IncidentPublicRecord,
  IoTIngestInput,
  NearbyIncidentsQuery,
  NearbyProvidersQuery,
  ProviderPublicRecord,
  ProviderReviewRecord,
  WardRecord,
} from '@tram-dan-sinh/shared';

export interface ConfirmIncidentResult {
  incident_id: string;
  previous_score: number;
  new_confidence_score: number;
  new_status: string;
  confirmations_count: number;
  denials_count: number;
  applied_weight: number;
  distance_meters: number | null;
}

export interface ProviderSensitiveRecord {
  id: string;
  display_name: string;
  phone_encrypted: string;
  zalo_enabled: boolean;
  status: string;
}

export interface CallSessionRecord {
  id: string;
  provider_id: string;
  device_hash: string;
  review_token_hash: string;
  review_submitted: boolean;
  expires_at: string;
}

export interface IoTStationAuthRecord {
  id: string;
  station_code: string;
  name: string;
  ward_id: string | null;
  road_name: string;
  lat: number;
  lng: number;
  warning_threshold_cm: number;
  danger_threshold_cm: number;
  critical_threshold_cm: number;
  api_key_hash: string;
  hmac_secret_ref: string;
  status: string;
}

export interface PurgeExpiredResult {
  purgedImagesCount: number;
  expiredIncidentsMarked: number;
  failedDeletions: number;
}

export interface TramdsRepository {
  pingHealth(): Promise<{ ok: boolean; latencyMs: number; mode: 'supabase' | 'demo' }>;

  getNearbyIncidents(query: NearbyIncidentsQuery): Promise<IncidentPublicRecord[]>;
  createIncident(
    input: CreateIncidentInput & {
      baseConfidence: number;
      expiresAt: string;
      sourceType?: 'community' | 'iot_sensor' | 'official';
      iotStationId?: string | null;
      waterDepthCm?: number | null;
    },
  ): Promise<IncidentPublicRecord>;
  confirmIncident(
    incidentId: string,
    input: ConfirmIncidentInput,
  ): Promise<ConfirmIncidentResult>;

  getNearbyProviders(query: NearbyProvidersQuery): Promise<ProviderPublicRecord[]>;
  getProviderSensitiveById(providerId: string): Promise<ProviderSensitiveRecord | null>;
  createCallSession(params: {
    providerId: string;
    deviceHash: string;
    ipHash: string;
    callerLat?: number;
    callerLng?: number;
    turnstileVerified: boolean;
    reviewTokenHash: string;
    expiresAt: string;
  }): Promise<{ id: string }>;
  getCallSessionById(sessionId: string): Promise<CallSessionRecord | null>;
  createVerifiedReview(
    providerId: string,
    input: CreateReviewInput,
  ): Promise<ProviderReviewRecord>;
  getProviderReviews(providerId: string, limit?: number): Promise<ProviderReviewRecord[]>;

  getIoTStationByCode(stationCode: string): Promise<IoTStationAuthRecord | null>;
  recordIoTReadingAndSyncIncident(params: {
    station: IoTStationAuthRecord;
    payload: IoTIngestInput;
    computedSeverity: 0 | 1 | 2 | 3;
  }): Promise<{ readingRecorded: boolean; incidentId: string | null }>;

  purgeExpiredIncidentImages(ttlDays: number): Promise<PurgeExpiredResult>;

  createPartnerLead(params: {
    input: CreatePartnerLeadInput;
    phoneEncrypted: string;
    phoneMasked: string;
    leadScore: number;
    leadTier: 'hot' | 'warm' | 'cold';
  }): Promise<{ id: string; leadScore: number; leadTier: 'hot' | 'warm' | 'cold' }>;

  searchWards(query: string, provinceSlug?: string): Promise<
    Array<WardRecord & { province_slug: string; province_name: string }>
  >;
}
