import type {
  AdminParseImportInput,
  AdminProfileRecord,
  AdminPromoteCandidateInput,
  AdminUpdateCandidateInput,
  AdminUpdateStationAnchorInput,
  CreateStationClaimInput,
  CreateStationReviewInput,
  DemandGapHotspotRecord,
  RevealPhoneResponse,
  RootAdminUpsertProfileInput,
  SourceCandidateRecord,
  StationCategoryId,
  StationPublicRecord,
  VoiceResolveInput,
  VoiceResolveResponse,
} from '@tram-dan-sinh/shared';
import { getOrCreateDeviceHash } from './device';
import { FALLBACK_STATIONS } from './fallback-data';

function resolveApiBase(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
  if (!raw) return 'http://localhost:4000';
  const candidate =
    raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
  return candidate.replace(/\/$/, '');
}

const API_BASE = resolveApiBase();

async function requestApi<T>(
  path: string,
  init?: RequestInit & { adminToken?: string },
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-device-hash': getOrCreateDeviceHash(),
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (init?.adminToken) {
    if (init.adminToken.startsWith('apikey:')) {
      headers['x-admin-api-key'] = init.adminToken.slice(7);
    } else {
      headers.Authorization = `Bearer ${init.adminToken}`;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const body = (await res.json().catch(() => ({}))) as {
    data?: T;
    error?: { message?: string };
  };

  if (!res.ok) {
    throw new Error(body.error?.message ?? `Lỗi kết nối máy chủ (${res.status})`);
  }
  return body.data as T;
}

export async function postVoiceResolve(
  input: Omit<VoiceResolveInput, 'deviceHash'>,
): Promise<VoiceResolveResponse> {
  return requestApi<VoiceResolveResponse>('/api/v1/voice/resolve', {
    method: 'POST',
    body: JSON.stringify({ ...input, deviceHash: getOrCreateDeviceHash() }),
  });
}

export async function fetchNearbyStations(params: {
  lat: number;
  lng: number;
  category?: StationCategoryId;
  maxRadiusMeters?: number;
}): Promise<StationPublicRecord[]> {
  try {
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      maxRadiusMeters: String(params.maxRadiusMeters ?? 6000),
    });
    if (params.category) qs.set('category', params.category);
    return await requestApi<StationPublicRecord[]>(`/api/v1/stations/nearby?${qs}`);
  } catch {
    return params.category
      ? FALLBACK_STATIONS.filter((s) => s.category === params.category)
      : FALLBACK_STATIONS;
  }
}

export async function postRevealStationPhone(
  stationId: string,
  params: { turnstileToken: string; callerLat?: number; callerLng?: number },
): Promise<RevealPhoneResponse> {
  return requestApi<RevealPhoneResponse>(`/api/v1/stations/${stationId}/reveal-phone`, {
    method: 'POST',
    body: JSON.stringify({
      deviceHash: getOrCreateDeviceHash(),
      turnstileToken: params.turnstileToken,
      callerLat: params.callerLat,
      callerLng: params.callerLng,
    }),
  });
}

export async function postStationReview(
  stationId: string,
  input: Omit<CreateStationReviewInput, 'deviceHash'>,
): Promise<{ newTrustScore: number; newMonitoringTier: string }> {
  return requestApi(`/api/v1/stations/${stationId}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ ...input, deviceHash: getOrCreateDeviceHash() }),
  });
}

export async function postStationClaim(
  stationId: string,
  input: Omit<CreateStationClaimInput, 'deviceHash'>,
): Promise<{ id: string; message: string }> {
  return requestApi(`/api/v1/stations/${stationId}/claim`, {
    method: 'POST',
    body: JSON.stringify({ ...input, deviceHash: getOrCreateDeviceHash() }),
  });
}

export async function patchPartnerOnDuty(
  stationId: string,
  isOnDuty: boolean,
): Promise<{ stationId: string; isOnDuty: boolean; updatedAt: string }> {
  return requestApi(`/api/v1/partner/stations/${stationId}/on-duty`, {
    method: 'PATCH',
    body: JSON.stringify({ isOnDuty }),
  });
}

// ---- Admin & Root Admin Portal API Helpers ----
export async function adminFetchSources(
  adminToken: string,
  status = 'all',
): Promise<SourceCandidateRecord[]> {
  return requestApi(`/api/v1/admin/sources?status=${encodeURIComponent(status)}`, { adminToken });
}

export async function adminParseQuickImport(
  adminToken: string,
  input: AdminParseImportInput,
): Promise<SourceCandidateRecord> {
  return requestApi('/api/v1/admin/sources/parse-import', {
    method: 'POST',
    adminToken,
    body: JSON.stringify(input),
  });
}

export async function adminUpdateSourceStatus(
  adminToken: string,
  candidateId: string,
  input: AdminUpdateCandidateInput,
): Promise<SourceCandidateRecord> {
  return requestApi(`/api/v1/admin/sources/${candidateId}`, {
    method: 'PATCH',
    adminToken,
    body: JSON.stringify(input),
  });
}

export async function adminPromoteSource(
  adminToken: string,
  candidateId: string,
  input: AdminPromoteCandidateInput,
): Promise<StationPublicRecord> {
  return requestApi(`/api/v1/admin/sources/${candidateId}/promote`, {
    method: 'POST',
    adminToken,
    body: JSON.stringify(input),
  });
}

export async function adminFetchStations(adminToken: string): Promise<StationPublicRecord[]> {
  return requestApi('/api/v1/admin/stations', { adminToken });
}

export async function adminUpdateStationAnchor(
  adminToken: string,
  stationId: string,
  input: AdminUpdateStationAnchorInput,
): Promise<StationPublicRecord> {
  return requestApi(`/api/v1/admin/stations/${stationId}/anchor`, {
    method: 'PATCH',
    adminToken,
    body: JSON.stringify(input),
  });
}

export async function adminFetchDemandGaps(
  adminToken: string,
): Promise<DemandGapHotspotRecord[]> {
  return requestApi('/api/v1/admin/demand-gaps', { adminToken });
}

export async function adminCreateDemandGapTask(
  adminToken: string,
  input: {
    category: StationCategoryId;
    provinceSlug: string;
    wardName: string;
    lat: number;
    lng: number;
    note: string;
  },
): Promise<SourceCandidateRecord> {
  return requestApi('/api/v1/admin/demand-gaps/create-task', {
    method: 'POST',
    adminToken,
    body: JSON.stringify(input),
  });
}

export async function adminFetchTelemetry(adminToken: string): Promise<{
  totalStations: number;
  tier1Stations: number;
  tier2Stations: number;
  hotMonitoringCount: number;
  pendingCandidatesCount: number;
  openUnmetDemandsCount: number;
  pendingClaimsCount: number;
}> {
  return requestApi('/api/v1/admin/telemetry', { adminToken });
}

export async function rootFetchAdminProfiles(adminToken: string): Promise<AdminProfileRecord[]> {
  return requestApi('/api/v1/admin/root/profiles', { adminToken });
}

export async function rootUpsertAdminProfile(
  adminToken: string,
  input: RootAdminUpsertProfileInput,
): Promise<AdminProfileRecord> {
  return requestApi('/api/v1/admin/root/profiles', {
    method: 'POST',
    adminToken,
    body: JSON.stringify(input),
  });
}
