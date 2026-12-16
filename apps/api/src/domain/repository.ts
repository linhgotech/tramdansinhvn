import type {
  AdminProfileRecord,
  AdminPromoteCandidateInput,
  AdminUpdateCandidateInput,
  AdminUpdateStationAnchorInput,
  CreateStationReviewInput,
  DemandGapHotspotRecord,
  MatchStationsQuery,
  RootAdminUpsertProfileInput,
  SourceCandidateRecord,
  StationCategoryId,
  StationPublicRecord,
  StationReviewRecord,
  UrgencyLevel,
} from '@tram-dan-sinh/shared';

export interface StationSensitiveRecord {
  id: string;
  display_name: string;
  phone_encrypted: string;
  status: string;
  owner_user_id: string | null;
}

export interface CallSessionRecord {
  id: string;
  station_id: string;
  device_hash: string;
  review_token_hash: string;
  review_submitted: boolean;
  expires_at: string;
}

export interface ReputationSweepResult {
  hotStationsFlagged: number;
  staleStationsEscalated: number;
  prunedVoiceLogs: number;
  prunedCallSessions: number;
}

export interface SystemTelemetryStats {
  totalStations: number;
  tier1Stations: number;
  tier2Stations: number;
  hotMonitoringCount: number;
  pendingCandidatesCount: number;
  openUnmetDemandsCount: number;
  pendingClaimsCount: number;
}

export interface TramdsV2Repository {
  pingHealth(): Promise<{ ok: boolean; latencyMs: number; mode: 'supabase' | 'demo' }>;

  // Public matching & Voice intent logging (no raw audio stored)
  matchNearbyStations(query: MatchStationsQuery): Promise<StationPublicRecord[]>;
  logVoiceRequest(params: {
    inputMode: 'voice_opus' | 'text' | 'quick_chip';
    intentCategory: StationCategoryId;
    urgency: UrgencyLevel;
    extractedSlots: Record<string, string>;
    needsClarification: boolean;
    matchedCount: number;
    tier1MatchedCount: number;
    lat: number;
    lng: number;
    deviceHash: string;
  }): Promise<void>;
  logUnmetDemand(params: {
    category: StationCategoryId;
    rawNeed: string;
    lat: number;
    lng: number;
    urgency: UrgencyLevel;
    deviceHash: string;
  }): Promise<{ id: string }>;

  // Anti-scrape phone reveal, verified reviews & claims
  getStationSensitiveById(stationId: string): Promise<StationSensitiveRecord | null>;
  createCallSession(params: {
    stationId: string;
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
    stationId: string,
    input: CreateStationReviewInput,
  ): Promise<{
    review: StationReviewRecord;
    newTrustScore: number;
    newMonitoringTier: 'hot' | 'stable' | 'cold';
  }>;
  createStationClaim(params: {
    stationId: string;
    claimantName: string;
    claimantPhoneEncrypted: string;
    claimantPhoneMasked: string;
    proofNote: string;
    deviceHash: string;
  }): Promise<{ id: string }>;

  // Partner On-Duty real-time toggle
  toggleStationOnDuty(
    stationId: string,
    isOnDuty: boolean,
  ): Promise<{ stationId: string; isOnDuty: boolean; updatedAt: string }>;

  // Admin & Root Admin Portal
  getAdminProfileByUserId(userId: string): Promise<AdminProfileRecord | null>;
  listSourceCandidates(filters: {
    status?: string;
    provinceSlug?: string;
  }): Promise<SourceCandidateRecord[]>;
  createSourceCandidate(params: {
    displayName: string;
    category: StationCategoryId;
    provinceSlug: string;
    addressText: string;
    lat: number;
    lng: number;
    phoneEncrypted: string | null;
    phoneMasked: string;
    sourceType: 'osm_overpass' | 'admin_quick_import' | 'demand_gap_task';
    sourceUrl: string | null;
    rawExcerpt: string;
    feedbackPositiveCount: number;
    feedbackNegativeCount: number;
    aiFeedbackSummary: string;
    adminNotes?: string;
  }): Promise<SourceCandidateRecord>;
  updateSourceCandidate(
    candidateId: string,
    input: AdminUpdateCandidateInput,
  ): Promise<SourceCandidateRecord>;
  promoteCandidateToStation(
    candidateId: string,
    input: AdminPromoteCandidateInput & {
      phoneEncrypted: string;
      phoneMasked: string;
    },
  ): Promise<StationPublicRecord>;
  listAllStationsForAdmin(provinceSlug?: string): Promise<StationPublicRecord[]>;
  updateStationAnchor(
    stationId: string,
    input: AdminUpdateStationAnchorInput,
  ): Promise<StationPublicRecord>;
  getDemandGapHotspots(provinceSlug?: string, days?: number): Promise<DemandGapHotspotRecord[]>;
  listAdminProfiles(): Promise<AdminProfileRecord[]>;
  upsertAdminProfile(input: RootAdminUpsertProfileInput): Promise<AdminProfileRecord>;
  getSystemTelemetry(): Promise<SystemTelemetryStats>;
  runReputationSweep(): Promise<ReputationSweepResult>;
}
