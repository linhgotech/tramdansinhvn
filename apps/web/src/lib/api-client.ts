import {
  TRAMDS_RPCS,
  type ConfirmIncidentInput,
  type CreateIncidentInput,
  type CreatePartnerLeadInput,
  type CreateReviewInput,
  type IncidentCategory,
  type IncidentPublicRecord,
  type ProviderPublicRecord,
  type ProviderReviewRecord,
  type RevealPhoneResponse,
  type ServiceCategoryId,
} from '@tram-dan-sinh/shared';
import { getPublicSupabaseClient } from './supabase-browser';
import { FALLBACK_PROVIDERS, getFallbackIncidents } from './fallback-data';
import { getOrCreateDeviceHash } from './device';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const INCIDENTS_CACHE_KEY = 'tramds_cache_incidents_v1';
const PROVIDERS_CACHE_KEY = 'tramds_cache_providers_v1';

export interface DataFetchOutcome<T> {
  data: T;
  source: 'supabase' | 'api' | 'offline_cache' | 'fallback';
  cachedAt?: string;
}

function saveCache<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      key,
      JSON.stringify({ savedAt: new Date().toISOString(), data }),
    );
  } catch {
    // Ignore quota errors
  }
}

function readCache<T>(key: string): { savedAt: string; data: T } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as { savedAt: string; data: T };
  } catch {
    return null;
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const deviceHash = getOrCreateDeviceHash();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'x-device-hash': deviceHash,
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await res.json().catch(() => ({}))) as {
    data?: T;
    error?: { code?: string; message?: string };
  };

  if (!res.ok) {
    throw new Error(payload.error?.message ?? `Lỗi kết nối máy chủ (${res.status})`);
  }
  return payload.data as T;
}

/**
 * Read-Heavy Path: Prefers direct Supabase PostGIS RPC (avoids Render Free cold start),
 * falls back to Fastify API, then localStorage PWA Offline Cache, then Can Tho fallback.
 */
export async function fetchNearbyIncidents(params: {
  lat: number;
  lng: number;
  radiusMeters?: number;
  category?: IncidentCategory;
}): Promise<DataFetchOutcome<IncidentPublicRecord[]>> {
  const radius = params.radiusMeters ?? 12_000;

  // 1. Direct Supabase PostGIS Read (0ms Render cold start!)
  const supabase = getPublicSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.rpc(TRAMDS_RPCS.GET_NEARBY_INCIDENTS, {
      p_lat: params.lat,
      p_lng: params.lng,
      p_radius_meters: radius,
      p_category: params.category ?? null,
    });
    if (!error && Array.isArray(data)) {
      const typed = data as IncidentPublicRecord[];
      saveCache(INCIDENTS_CACHE_KEY, typed);
      return { data: typed, source: 'supabase' };
    }
  }

  // 2. API Read Fallback
  try {
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      radiusMeters: String(radius),
    });
    if (params.category) qs.set('category', params.category);
    const data = await apiRequest<IncidentPublicRecord[]>(`/api/v1/incidents/nearby?${qs}`);
    saveCache(INCIDENTS_CACHE_KEY, data);
    return { data, source: 'api' };
  } catch {
    const cached = readCache<IncidentPublicRecord[]>(INCIDENTS_CACHE_KEY);
    if (cached) {
      return { data: cached.data, source: 'offline_cache', cachedAt: cached.savedAt };
    }
    return { data: getFallbackIncidents(), source: 'fallback' };
  }
}

export async function fetchNearbyProviders(params: {
  lat: number;
  lng: number;
  radiusMeters?: number;
  category?: ServiceCategoryId;
  verifiedOnly?: boolean;
}): Promise<DataFetchOutcome<ProviderPublicRecord[]>> {
  const radius = params.radiusMeters ?? 5_000;

  const supabase = getPublicSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase.rpc(TRAMDS_RPCS.GET_NEARBY_PROVIDERS, {
      p_lat: params.lat,
      p_lng: params.lng,
      p_radius_meters: radius,
      p_category: params.category ?? null,
      p_verified_only: params.verifiedOnly ?? false,
      p_limit: 25,
    });
    if (!error && Array.isArray(data)) {
      const typed = data as ProviderPublicRecord[];
      saveCache(PROVIDERS_CACHE_KEY, typed);
      return { data: typed, source: 'supabase' };
    }
  }

  try {
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      radiusMeters: String(radius),
      verifiedOnly: String(Boolean(params.verifiedOnly)),
    });
    if (params.category) qs.set('category', params.category);
    const data = await apiRequest<ProviderPublicRecord[]>(`/api/v1/providers/nearby?${qs}`);
    saveCache(PROVIDERS_CACHE_KEY, data);
    return { data, source: 'api' };
  } catch {
    const cached = readCache<ProviderPublicRecord[]>(PROVIDERS_CACHE_KEY);
    if (cached) {
      const filtered = params.category
        ? cached.data.filter(
            (p) =>
              p.service_category === params.category ||
              p.secondary_categories.includes(params.category!),
          )
        : cached.data;
      return { data: filtered, source: 'offline_cache', cachedAt: cached.savedAt };
    }

    const fallback = params.category
      ? FALLBACK_PROVIDERS.filter(
          (p) =>
            p.service_category === params.category ||
            p.secondary_categories.includes(params.category!),
        )
      : FALLBACK_PROVIDERS;
    return { data: fallback, source: 'fallback' };
  }
}

export async function postReportIncident(
  input: CreateIncidentInput,
): Promise<IncidentPublicRecord> {
  return apiRequest<IncidentPublicRecord>('/api/v1/incidents', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function postConfirmIncident(
  incidentId: string,
  input: ConfirmIncidentInput,
): Promise<{
  incident_id: string;
  new_confidence_score: number;
  new_status: string;
  confirmations_count: number;
  denials_count: number;
}> {
  return apiRequest(`/api/v1/incidents/${incidentId}/confirm`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function postRevealPhone(
  providerId: string,
  params: {
    turnstileToken: string;
    callerLat?: number;
    callerLng?: number;
  },
): Promise<RevealPhoneResponse> {
  return apiRequest<RevealPhoneResponse>(`/api/v1/providers/${providerId}/reveal-phone`, {
    method: 'POST',
    body: JSON.stringify({
      deviceHash: getOrCreateDeviceHash(),
      turnstileToken: params.turnstileToken,
      callerLat: params.callerLat,
      callerLng: params.callerLng,
    }),
  });
}

export async function postProviderReview(
  providerId: string,
  input: Omit<CreateReviewInput, 'deviceHash'>,
): Promise<ProviderReviewRecord> {
  return apiRequest<ProviderReviewRecord>(`/api/v1/providers/${providerId}/reviews`, {
    method: 'POST',
    body: JSON.stringify({
      ...input,
      deviceHash: getOrCreateDeviceHash(),
    }),
  });
}

export async function postPartnerLead(input: CreatePartnerLeadInput): Promise<{
  id: string;
  leadScore: number;
  leadTier: 'hot' | 'warm' | 'cold';
  nextActionMessage: string;
}> {
  return apiRequest('/api/v1/partners/leads', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
