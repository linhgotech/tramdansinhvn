import type {
  AdminBentoDashboardPayload,
  AdminResolveDisputeRequest,
  AdminUpsertPriceShieldRequest,
  AdminVerifyProviderRequest,
  DemandGapRecord,
  DispatchBidRecord,
  DispatchCategoryId,
  DispatchRecord,
  DispatchStatus,
  DispatchUrgency,
  DisputeType,
  PriceShieldRecord,
  ProviderPublicRecord,
  RegisterMicroProRequest,
  SecurityDisputeRecord,
  UserRole,
} from '@tram-dan-sinh/shared';

export interface AdminActorProfile {
  id: string;
  auth_user_id: string | null;
  role: UserRole;
  full_name: string;
  email: string;
  assigned_province_codes: string[];
  is_active: boolean;
}

export interface ProviderEncryptedSecret {
  id: string;
  display_name: string;
  provider_type: 'fixed_anchor' | 'micro_pro';
  trust_score: number;
  lat: number;
  lng: number;
  address_text: string;
  phone_masked: string;
  phone_encrypted: string;
}

export interface AcceptBidLockResult {
  ok: boolean;
  errorCode: string | null;
  matchedProviderId: string | null;
  quotedPriceVnd: number | null;
  etaMinutes: number | null;
  isWithinShield: boolean;
}

export interface TramdsV3Repository {
  ping(): Promise<boolean>;

  // Price Shields
  getPriceShield(provinceCode: string, category: DispatchCategoryId): Promise<PriceShieldRecord>;
  listPriceShields(provinceCode?: string): Promise<PriceShieldRecord[]>;
  upsertPriceShield(input: AdminUpsertPriceShieldRequest): Promise<PriceShieldRecord>;

  // Providers & Wave Matching
  findWaveProviders(params: {
    lat: number;
    lng: number;
    category: DispatchCategoryId;
    radiusMeters: number;
    limit: number;
    excludeIds?: string[];
    preferredProviderId?: string | null;
  }): Promise<ProviderPublicRecord[]>;
  findFallbackProviders(params: {
    lat: number;
    lng: number;
    category: DispatchCategoryId;
    limit: number;
  }): Promise<ProviderPublicRecord[]>;
  getProviderWithSecret(providerId: string): Promise<ProviderEncryptedSecret | null>;
  listProviders(provinceCode?: string): Promise<ProviderPublicRecord[]>;
  findLastFiveStarProvider(
    deviceHash: string,
    category: DispatchCategoryId,
  ): Promise<string | null>;
  updateProviderDuty(params: {
    providerId: string;
    isOnDuty: boolean;
    lat?: number;
    lng?: number;
  }): Promise<ProviderPublicRecord | null>;
  registerProvider(
    input: RegisterMicroProRequest,
    phoneMasked: string,
    phoneEncrypted: string,
  ): Promise<ProviderPublicRecord>;
  verifyProvider(
    providerId: string,
    input: AdminVerifyProviderRequest,
  ): Promise<ProviderPublicRecord | null>;

  // Dispatches & Atomic Bids
  createDispatch(params: {
    deviceHash: string;
    lat: number;
    lng: number;
    provinceCode: string;
    category: DispatchCategoryId;
    urgency: DispatchUrgency;
    cleanSummary: string;
    priceShieldMin: number;
    priceShieldMax: number;
    preferredProviderId: string | null;
  }): Promise<DispatchRecord>;
  getDispatchById(dispatchId: string): Promise<DispatchRecord | null>;
  listLiveDispatches(provinceCode?: string): Promise<DispatchRecord[]>;
  updateDispatchWave(
    dispatchId: string,
    nextWave: 1 | 2 | 3,
    nextStatus: DispatchStatus,
  ): Promise<DispatchRecord | null>;
  createBid(params: {
    dispatchId: string;
    providerId: string;
    quotedPriceVnd: number;
    etaMinutes: number;
    note: string;
    isWithinShield: boolean;
  }): Promise<DispatchBidRecord>;
  acceptBidAtomic(params: {
    dispatchId: string;
    bidId: string;
    deviceHash: string;
  }): Promise<AcceptBidLockResult>;

  // Reviews, Demand Gaps & Security Disputes
  createReviewAndRecalculate(params: {
    dispatchId: string;
    providerId: string;
    deviceHash: string;
    rating: number;
    isPriceHonest: boolean;
    quickTags: string[];
  }): Promise<{ newTrustScore: number; newAcceptanceRate: number; newMedianEta: number }>;
  logDemandGap(params: {
    dispatchId: string | null;
    lat: number;
    lng: number;
    provinceCode: string;
    category: DispatchCategoryId;
    rawNeed: string;
  }): Promise<DemandGapRecord>;
  resolveDemandGap(gapId: string): Promise<DemandGapRecord | null>;
  logSecurityDispute(params: {
    type: DisputeType;
    dispatchId?: string | null;
    providerId?: string | null;
    deviceHash?: string | null;
    details: Record<string, unknown>;
  }): Promise<SecurityDisputeRecord>;
  updateDisputeStatus(
    disputeId: string,
    input: AdminResolveDisputeRequest,
  ): Promise<SecurityDisputeRecord | null>;

  // RBAC & Admin Dashboard & Cron
  getAdminProfileByAuthId(authUserId: string): Promise<AdminActorProfile | null>;
  getAdminBentoDashboard(provinceCodes?: string[]): Promise<AdminBentoDashboardPayload>;
  runCleanupExpired(): Promise<{
    expiredDispatchesClosed: number;
    purgedOldDispatches: number;
    purgedOldBotLogs: number;
    ranAt: string;
  }>;
}
