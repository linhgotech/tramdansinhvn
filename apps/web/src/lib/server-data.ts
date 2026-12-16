import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  calculateDistanceMeters,
  PROVINCE_BY_SLUG,
  TRAMDS_RPCS,
  TRAMDS_TABLES,
  type StationCategoryId,
  type StationPublicRecord,
} from '@tram-dan-sinh/shared';
import { FALLBACK_STATIONS, FALLBACK_WARDS, type WardWithProvince } from './fallback-data';

function sanitizeEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  return raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function getValidatedHttpUrl(raw: string | undefined): string | null {
  const cleaned = sanitizeEnvValue(raw);
  if (!cleaned || cleaned.includes('YOUR_PROJECT_REF') || cleaned.startsWith('postgres')) {
    return null;
  }
  const candidate =
    cleaned.startsWith('http://') || cleaned.startsWith('https://')
      ? cleaned
      : /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(cleaned)
        ? `https://${cleaned}`
        : cleaned;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function getServerAnonSupabase(): SupabaseClient | null {
  const url = getValidatedHttpUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = sanitizeEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!url || !anonKey || anonKey.includes('your-supabase')) return null;
  try {
    return createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch {
    return null;
  }
}

export interface WardSeoBundle {
  ward: WardWithProvince;
  neighborWards: WardWithProvince[];
  stations: StationPublicRecord[];
}

export async function getIndexedWardsForProvince(
  provinceSlug = 'can-tho',
): Promise<WardWithProvince[]> {
  const supabase = getServerAnonSupabase();
  if (supabase) {
    try {
      const { data } = await supabase
        .from(TRAMDS_TABLES.WARDS)
        .select(
          `id, province_id, code, slug, name, ward_type, legacy_names, legacy_district, merger_note, center_lat, center_lng, ${TRAMDS_TABLES.PROVINCES}!inner(slug, name)`,
        )
        .eq(`${TRAMDS_TABLES.PROVINCES}.slug`, provinceSlug)
        .limit(120);

      if (data && data.length > 0) {
        type Joined = WardWithProvince & {
          tramds_provinces: { slug: string; name: string } | Array<{ slug: string; name: string }>;
        };
        return (data as unknown as Joined[]).map((r) => {
          const p = Array.isArray(r.tramds_provinces) ? r.tramds_provinces[0] : r.tramds_provinces;
          return {
            ...r,
            province_slug: p?.slug ?? provinceSlug,
            province_name: p?.name ?? PROVINCE_BY_SLUG[provinceSlug]?.name ?? provinceSlug,
          };
        });
      }
    } catch {
      // Gracefully fall back to bundled Can Tho wards during build or transient network hiccups
    }
  }
  return FALLBACK_WARDS.filter((w) => w.province_slug === provinceSlug);
}

export async function getWardSeoBundle(
  provinceSlug: string,
  wardSlug: string,
  categoryFilter?: StationCategoryId,
): Promise<WardSeoBundle | null> {
  const provinceMeta = PROVINCE_BY_SLUG[provinceSlug];
  if (!provinceMeta) return null;

  const supabase = getServerAnonSupabase();
  let ward: WardWithProvince | null = null;
  let neighborWards: WardWithProvince[] = [];
  let stations: StationPublicRecord[] = [];

  if (supabase) {
    try {
      const { data: wardRow } = await supabase
        .from(TRAMDS_TABLES.WARDS)
        .select(
          `id, province_id, code, slug, name, ward_type, legacy_names, legacy_district, merger_note, center_lat, center_lng, ${TRAMDS_TABLES.PROVINCES}!inner(slug, name)`,
        )
        .eq('slug', wardSlug)
        .eq(`${TRAMDS_TABLES.PROVINCES}.slug`, provinceSlug)
        .maybeSingle();

      if (wardRow) {
        type Joined = WardWithProvince & {
          tramds_provinces: { slug: string; name: string } | Array<{ slug: string; name: string }>;
        };
        const typed = wardRow as unknown as Joined;
        const p = Array.isArray(typed.tramds_provinces)
          ? typed.tramds_provinces[0]
          : typed.tramds_provinces;
        ward = {
          ...typed,
          province_slug: p?.slug ?? provinceSlug,
          province_name: p?.name ?? provinceMeta.name,
        };

        const [stRes, sibRes] = await Promise.all([
          supabase.rpc(TRAMDS_RPCS.MATCH_NEARBY_STATIONS, {
            p_lat: ward.center_lat,
            p_lng: ward.center_lng,
            p_category: categoryFilter ?? null,
            p_urgency: 'normal',
            p_max_radius_m: 6000,
            p_limit: 12,
          }),
          supabase
            .from(TRAMDS_TABLES.WARDS)
            .select(
              'id, province_id, code, slug, name, ward_type, legacy_names, legacy_district, merger_note, center_lat, center_lng',
            )
            .eq('province_id', ward.province_id)
            .neq('slug', wardSlug)
            .limit(8),
        ]);

        stations = (stRes.data ?? []) as StationPublicRecord[];
        neighborWards = ((sibRes.data ?? []) as WardWithProvince[]).map((n) => ({
          ...n,
          province_slug: provinceSlug,
          province_name: provinceMeta.name,
        }));
      }
    } catch {
      ward = null;
    }
  }

  if (!ward) {
    const matched = FALLBACK_WARDS.find(
      (w) => w.province_slug === provinceSlug && w.slug === wardSlug,
    );
    if (!matched) {
      if (!wardSlug.startsWith('phuong-') && !wardSlug.startsWith('xa-')) return null;
      const readable = wardSlug
        .replace(/^phuong-/, 'Phường ')
        .replace(/^xa-/, 'Xã ')
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      ward = {
        id: `auto-${provinceSlug}-${wardSlug}`,
        province_id: `prov-${provinceSlug}`,
        province_slug: provinceSlug,
        province_name: provinceMeta.name,
        code: `${provinceMeta.code}-AUTO`,
        slug: wardSlug,
        name: readable,
        ward_type: wardSlug.startsWith('xa-') ? 'Xã' : 'Phường',
        legacy_names: [`Đơn vị hành chính trước sáp nhập tại ${provinceMeta.name}`],
        legacy_district: provinceMeta.name,
        merger_note: `Trang dịch vụ & Trạm Neo Dân Sinh thuộc mạng lưới 3.321 xã/phường toàn quốc tại ${provinceMeta.name}.`,
        center_lat: provinceMeta.centerLat,
        center_lng: provinceMeta.centerLng,
      };
    } else {
      ward = matched;
    }

    neighborWards = FALLBACK_WARDS.filter(
      (w) => w.province_slug === provinceSlug && w.slug !== wardSlug,
    );
    stations = FALLBACK_STATIONS.filter((s) => !categoryFilter || s.category === categoryFilter)
      .map((s) => ({
        ...s,
        distance_meters: calculateDistanceMeters(ward!.center_lat, ward!.center_lng, s.lat, s.lng),
      }))
      .sort((a, b) => (a.distance_meters ?? 0) - (b.distance_meters ?? 0));
  }

  return { ward, neighborWards, stations };
}
