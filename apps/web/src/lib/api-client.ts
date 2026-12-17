import type {
  AcceptBidRevealResponse,
  AdminBentoDashboardPayload,
  AdminResolveDisputeRequest,
  AdminUpsertPriceShieldRequest,
  AdminVerifyProviderRequest,
  DemandGapRecord,
  DispatchBidRecord,
  DispatchCategoryId,
  DispatchRecord,
  PriceShieldRecord,
  ProviderPublicRecord,
  RegisterMicroProRequest,
  SecurityDisputeRecord,
  SubmitBidRequest,
  SubmitDispatchReview,
} from '@tram-dan-sinh/shared';
import { getOrCreateDeviceHash } from './device';

function resolveApiBase(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Fallback
  }
  return 'http://localhost:4000';
}

const API_BASE = resolveApiBase();

async function requestJson<T>(
  path: string,
  options: RequestInit & { adminToken?: string } = {},
): Promise<T> {
  const { adminToken, headers, ...rest } = options;
  const deviceHash = getOrCreateDeviceHash();

  const mergedHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-device-hash': deviceHash,
    ...(headers as Record<string, string> | undefined),
  };

  if (adminToken) {
    if (adminToken.startsWith('apikey:')) {
      mergedHeaders['x-admin-api-key'] = adminToken.slice(7).trim();
    } else {
      mergedHeaders.Authorization = `Bearer ${adminToken}`;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: mergedHeaders,
    cache: 'no-store',
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string };
  } & T;

  if (!res.ok) {
    throw new Error(data.error?.message ?? `Yêu cầu thất bại (HTTP ${res.status}).`);
  }
  return data;
}

/* ---------------- Citizen Reverse Voice-Dispatch APIs ---------------- */

export async function postVoiceDispatch(payload: {
  inputMode: 'voice_opus' | 'text' | 'quick_chip';
  audioBase64?: string;
  audioMimeType?: string;
  textQuery?: string;
  quickCategory?: DispatchCategoryId;
  lat: number;
  lng: number;
  provinceCode?: string;
  preferredProviderId?: string;
  turnstileToken?: string;
}): Promise<{
  dispatch: DispatchRecord;
  waveProviders: ProviderPublicRecord[];
  recalledPreviousProvider: boolean;
}> {
  return requestJson('/api/v3/dispatches/voice', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      provinceCode: payload.provinceCode ?? 'CT',
      deviceHash: getOrCreateDeviceHash(),
    }),
  });
}

export async function getDispatchSession(dispatchId: string): Promise<DispatchRecord> {
  const res = await requestJson<{ dispatch: DispatchRecord }>(`/api/v3/dispatches/${dispatchId}`);
  return res.dispatch;
}

export async function postExpandWave(
  dispatchId: string,
  forceFallback = false,
): Promise<{
  dispatch: DispatchRecord;
  notifiedProviders: ProviderPublicRecord[];
  fallbackProviders: ProviderPublicRecord[];
  demandGapLogged: boolean;
}> {
  return requestJson(`/api/v3/dispatches/${dispatchId}/expand-wave`, {
    method: 'POST',
    body: JSON.stringify({
      deviceHash: getOrCreateDeviceHash(),
      forceFallback,
    }),
  });
}

export async function postAcceptBid(
  dispatchId: string,
  bidId: string,
  turnstileToken?: string,
): Promise<AcceptBidRevealResponse> {
  return requestJson(`/api/v3/dispatches/${dispatchId}/accept`, {
    method: 'POST',
    body: JSON.stringify({
      bidId,
      deviceHash: getOrCreateDeviceHash(),
      turnstileToken,
    }),
  });
}

export async function postDispatchReview(
  dispatchId: string,
  payload: Omit<SubmitDispatchReview, 'deviceHash'>,
): Promise<{
  newTrustScore: number;
  newAcceptanceRate: number;
  newMedianEta: number;
  disputeOpened: boolean;
}> {
  return requestJson(`/api/v3/dispatches/${dispatchId}/review`, {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      deviceHash: getOrCreateDeviceHash(),
    }),
  });
}

/* ---------------- Partner & Micro-Pro Hub APIs ---------------- */

export async function fetchPartnerProviders(provinceCode?: string): Promise<ProviderPublicRecord[]> {
  const q = provinceCode ? `?provinceCode=${encodeURIComponent(provinceCode)}` : '';
  const res = await requestJson<{ providers: ProviderPublicRecord[] }>(`/api/v3/partner/providers${q}`);
  return res.providers;
}

export async function fetchLiveWaves(provinceCode?: string): Promise<DispatchRecord[]> {
  const q = provinceCode ? `?provinceCode=${encodeURIComponent(provinceCode)}` : '';
  const res = await requestJson<{ dispatches: DispatchRecord[] }>(`/api/v3/partner/live-waves${q}`);
  return res.dispatches;
}

export async function patchPartnerDuty(payload: {
  providerId: string;
  isOnDuty: boolean;
  lat?: number;
  lng?: number;
}): Promise<ProviderPublicRecord> {
  const res = await requestJson<{ provider: ProviderPublicRecord }>('/api/v3/partner/duty', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.provider;
}

export async function postPartnerBid(
  dispatchId: string,
  payload: SubmitBidRequest,
): Promise<DispatchBidRecord> {
  const res = await requestJson<{ bid: DispatchBidRecord }>(`/api/v3/dispatches/${dispatchId}/bids`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.bid;
}

export async function postRegisterMicroPro(
  payload: RegisterMicroProRequest,
): Promise<{ provider: ProviderPublicRecord; message: string }> {
  return requestJson('/api/v3/partner/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/* ---------------- Admin Fintech Bento Control Center APIs ---------------- */

export async function fetchAdminBentoDashboard(
  adminToken: string,
): Promise<{
  actor: { email: string; role: string; assignedProvinceCodes: string[] };
  dashboard: AdminBentoDashboardPayload;
}> {
  return requestJson('/api/v3/admin/dashboard', { adminToken });
}

export async function adminVerifyProvider(
  adminToken: string,
  providerId: string,
  payload: AdminVerifyProviderRequest,
): Promise<ProviderPublicRecord> {
  const res = await requestJson<{ provider: ProviderPublicRecord }>(
    `/api/v3/admin/providers/${providerId}/verify`,
    { method: 'PATCH', adminToken, body: JSON.stringify(payload) },
  );
  return res.provider;
}

export async function adminUpsertPriceShield(
  adminToken: string,
  payload: AdminUpsertPriceShieldRequest,
): Promise<PriceShieldRecord> {
  const res = await requestJson<{ priceShield: PriceShieldRecord }>('/api/v3/admin/price-shields', {
    method: 'POST',
    adminToken,
    body: JSON.stringify(payload),
  });
  return res.priceShield;
}

export async function adminUpdateDispute(
  adminToken: string,
  disputeId: string,
  payload: AdminResolveDisputeRequest,
): Promise<SecurityDisputeRecord> {
  const res = await requestJson<{ dispute: SecurityDisputeRecord }>(
    `/api/v3/admin/disputes/${disputeId}`,
    { method: 'PATCH', adminToken, body: JSON.stringify(payload) },
  );
  return res.dispute;
}

export async function adminResolveDemandGap(
  adminToken: string,
  gapId: string,
): Promise<DemandGapRecord> {
  const res = await requestJson<{ demandGap: DemandGapRecord }>(
    `/api/v3/admin/demand-gaps/${gapId}/resolve`,
    { method: 'PATCH', adminToken },
  );
  return res.demandGap;
}
