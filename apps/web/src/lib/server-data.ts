import { createClient } from '@supabase/supabase-js';
import {
  calculateDistanceMeters,
  PROVINCE_BY_SLUG,
  TRAMDS_RPCS,
  TRAMDS_TABLES,
  type IncidentPublicRecord,
  type ProviderPublicRecord,
  type ServiceCategoryId,
  type UtilityScheduleRecord,
} from '@tram-dan-sinh/shared';
import {
  FALLBACK_PROVIDERS,
  FALLBACK_WARDS,
  getFallbackIncidents,
  getFallbackSchedules,
  type WardWithProvince,
} from './fallback-data';

function getServerAnonSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey || url.includes('YOUR_PROJECT_REF')) {
    return null;
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface WardHandbookBundle {
  ward: WardWithProvince;
  neighborWards: WardWithProvince[];
  nearbyIncidents: IncidentPublicRecord[];
  nearbyProviders: ProviderPublicRecord[];
  schedules: UtilityScheduleRecord[];
}

export async function getAllIndexedWardsForProvince(
  provinceSlug = 'can-tho',
): Promise<WardWithProvince[]> {
  const supabase = getServerAnonSupabase();
  if (supabase) {
    const { data } = await supabase
      .from(TRAMDS_TABLES.WARDS)
      .select(
        `id, province_id, code, slug, name, ward_type, legacy_names, legacy_district, merger_note, center_lat, center_lng, flood_risk_level, emergency_contacts, ${TRAMDS_TABLES.PROVINCES}!inner(slug, name)`,
      )
      .eq(`${TRAMDS_TABLES.PROVINCES}.slug`, provinceSlug)
      .limit(120);

    if (data && data.length > 0) {
      type Joined = WardWithProvince & {
        tramds_provinces: { slug: string; name: string } | Array<{ slug: string; name: string }>;
      };
      return (data as unknown as Joined[]).map((r) => {
        const prov = Array.isArray(r.tramds_provinces)
          ? r.tramds_provinces[0]
          : r.tramds_provinces;
        return {
          ...r,
          province_slug: prov?.slug ?? provinceSlug,
          province_name: prov?.name ?? PROVINCE_BY_SLUG[provinceSlug]?.name ?? provinceSlug,
        };
      });
    }
  }

  return FALLBACK_WARDS.filter((w) => w.province_slug === provinceSlug);
}

export async function getWardHandbookData(
  provinceSlug: string,
  wardSlug: string,
  serviceFilter?: ServiceCategoryId,
): Promise<WardHandbookBundle | null> {
  const provinceMeta = PROVINCE_BY_SLUG[provinceSlug];
  if (!provinceMeta) return null;

  const supabase = getServerAnonSupabase();
  let ward: WardWithProvince | null = null;
  let neighborWards: WardWithProvince[] = [];
  let nearbyIncidents: IncidentPublicRecord[] = [];
  let nearbyProviders: ProviderPublicRecord[] = [];
  let schedules: UtilityScheduleRecord[] = [];

  if (supabase) {
    const { data: wardRow } = await supabase
      .from(TRAMDS_TABLES.WARDS)
      .select(
        `id, province_id, code, slug, name, ward_type, legacy_names, legacy_district, merger_note, center_lat, center_lng, flood_risk_level, emergency_contacts, ${TRAMDS_TABLES.PROVINCES}!inner(slug, name)`,
      )
      .eq('slug', wardSlug)
      .eq(`${TRAMDS_TABLES.PROVINCES}.slug`, provinceSlug)
      .maybeSingle();

    if (wardRow) {
      type Joined = WardWithProvince & {
        tramds_provinces: { slug: string; name: string } | Array<{ slug: string; name: string }>;
      };
      const typed = wardRow as unknown as Joined;
      const prov = Array.isArray(typed.tramds_provinces)
        ? typed.tramds_provinces[0]
        : typed.tramds_provinces;
      ward = {
        ...typed,
        province_slug: prov?.slug ?? provinceSlug,
        province_name: prov?.name ?? provinceMeta.name,
      };

      const [incRes, provRes, schedRes, sibRes] = await Promise.all([
        supabase.rpc(TRAMDS_RPCS.GET_NEARBY_INCIDENTS, {
          p_lat: ward.center_lat,
          p_lng: ward.center_lng,
          p_radius_meters: 6000,
          p_category: null,
        }),
        supabase.rpc(TRAMDS_RPCS.GET_NEARBY_PROVIDERS, {
          p_lat: ward.center_lat,
          p_lng: ward.center_lng,
          p_radius_meters: 5000,
          p_category: serviceFilter ?? null,
          p_verified_only: false,
          p_limit: 12,
        }),
        supabase
          .from(TRAMDS_TABLES.UTILITY_SCHEDULES)
          .select('*')
          .eq('province_id', ward.province_id)
          .order('start_time', { ascending: true })
          .limit(8),
        supabase
          .from(TRAMDS_TABLES.WARDS)
          .select(
            'id, province_id, code, slug, name, ward_type, legacy_names, legacy_district, merger_note, center_lat, center_lng, flood_risk_level, emergency_contacts',
          )
          .eq('province_id', ward.province_id)
          .neq('slug', wardSlug)
          .limit(8),
      ]);

      nearbyIncidents = (incRes.data ?? []) as IncidentPublicRecord[];
      nearbyProviders = (provRes.data ?? []) as ProviderPublicRecord[];
      schedules = (schedRes.data ?? []) as UtilityScheduleRecord[];
      neighborWards = ((sibRes.data ?? []) as WardWithProvince[]).map((n) => ({
        ...n,
        province_slug: provinceSlug,
        province_name: provinceMeta.name,
      }));
    }
  }

  if (!ward) {
    const matched = FALLBACK_WARDS.find(
      (w) => w.province_slug === provinceSlug && w.slug === wardSlug,
    );
    if (!matched) {
      // Programmatic fallback for any valid province slug + synthetic ward slug during Phase 2 expansion
      if (!wardSlug.startsWith('phuong-') && !wardSlug.startsWith('xa-')) {
        return null;
      }
      const readableName = wardSlug
        .replace(/^phuong-/, 'Phường ')
        .replace(/^xa-/, 'Xã ')
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

      ward = {
        id: `programmatic-${provinceSlug}-${wardSlug}`,
        province_id: `prov-${provinceSlug}`,
        province_slug: provinceSlug,
        province_name: provinceMeta.name,
        code: `${provinceMeta.code}-AUTO`,
        slug: wardSlug,
        name: readableName,
        ward_type: wardSlug.startsWith('xa-') ? 'Xã' : 'Phường',
        legacy_names: [`Đơn vị hành chính trước sáp nhập tại ${provinceMeta.name}`],
        legacy_district: provinceMeta.name,
        merger_note: `Trang Sổ Tay Phường Số thuộc mạng lưới 3.321 xã/phường toàn quốc của Trạm Dân Sinh tại ${provinceMeta.name}.`,
        center_lat: provinceMeta.centerLat,
        center_lng: provinceMeta.centerLng,
        flood_risk_level: 1,
        emergency_contacts: [
          { label: 'Cứu hỏa / Cứu nạn', phone: '114' },
          { label: 'Cấp cứu y tế', phone: '115' },
        ],
      };
    } else {
      ward = matched;
    }

    neighborWards = FALLBACK_WARDS.filter(
      (w) => w.province_slug === provinceSlug && w.slug !== wardSlug,
    );
    nearbyIncidents = getFallbackIncidents()
      .map((i) => ({
        ...i,
        distance_meters: calculateDistanceMeters(ward!.center_lat, ward!.center_lng, i.lat, i.lng),
      }))
      .filter((i) => (i.distance_meters ?? 99999) <= 8000);

    nearbyProviders = FALLBACK_PROVIDERS.filter(
      (p) =>
        !serviceFilter ||
        p.service_category === serviceFilter ||
        p.secondary_categories.includes(serviceFilter),
    )
      .map((p) => ({
        ...p,
        distance_meters: calculateDistanceMeters(ward!.center_lat, ward!.center_lng, p.lat, p.lng),
      }))
      .sort((a, b) => (a.distance_meters ?? 0) - (b.distance_meters ?? 0));

    schedules = provinceSlug === 'can-tho' ? getFallbackSchedules() : [];
  }

  return {
    ward,
    neighborWards,
    nearbyIncidents,
    nearbyProviders,
    schedules,
  };
}
