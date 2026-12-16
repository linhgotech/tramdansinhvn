-- ============================================================================
-- TRẠM DÂN SINH v2.0 - MIGRATION 002: ZERO-TRUST RLS & RBAC POLICIES
-- Roles: anon, authenticated, station_owner, local_admin (province-scoped), root_admin
-- 100% of 10 tramds_* tables enforce RLS + Column-Level Phone Isolation
-- ============================================================================

SET search_path TO public, extensions;

-- 1. Enable RLS on ALL 10 V2.0 tables
ALTER TABLE public.tramds_provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_wards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_source_candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_station_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_voice_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_unmet_demands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_call_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_station_reviews ENABLE ROW LEVEL SECURITY;

-- 2. RBAC Helper Functions (SECURITY DEFINER to avoid recursive RLS lookup)
CREATE OR REPLACE FUNCTION public.tramds_is_root_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tramds_admin_profiles
    WHERE user_id = auth.uid()
      AND role = 'root_admin'
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.tramds_is_admin_for_province(p_province_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tramds_admin_profiles
    WHERE user_id = auth.uid()
      AND is_active = TRUE
      AND (
        role = 'root_admin'
        OR (role = 'local_admin' AND p_province_id = ANY(assigned_province_ids))
      )
  );
$$;

-- 3. Zero-Trust Column-Level Isolation (Block anon/authenticated from phone_encrypted & private tables)
REVOKE ALL ON public.tramds_stations FROM anon, authenticated;
GRANT SELECT (
  id, slug, display_name, category, tier, status, trust_score, monitoring_tier,
  anchor_mode, is_on_duty, province_id, ward_id, address_text, lat, lng,
  service_radius_m, operating_hours, is_late_night, price_min, price_max,
  price_note, phone_masked, source_origin, reviews_count, helpful_rate,
  total_calls, last_verified_at, created_at, updated_at
) ON public.tramds_stations TO anon, authenticated;
-- Station owners may update ONLY `is_on_duty` directly if authenticated via Supabase Auth
GRANT UPDATE (is_on_duty) ON public.tramds_stations TO authenticated;

REVOKE ALL ON public.tramds_station_reviews FROM anon, authenticated;
GRANT SELECT (
  id, station_id, is_helpful, answered, rating, report_reason, comment, status, created_at
) ON public.tramds_station_reviews TO anon, authenticated;

-- Strictly lock private/internal tables from anon; authenticated admins gain access ONLY via RLS below
REVOKE ALL ON public.tramds_call_sessions FROM anon, authenticated;
REVOKE ALL ON public.tramds_voice_requests FROM anon;
REVOKE ALL ON public.tramds_unmet_demands FROM anon;
REVOKE ALL ON public.tramds_source_candidates FROM anon;
REVOKE ALL ON public.tramds_station_claims FROM anon;
REVOKE ALL ON public.tramds_admin_profiles FROM anon;

-- ============================================================================
-- 4. RLS Policies per Table
-- ============================================================================

-- tramds_provinces & tramds_wards: Public Read, Root Admin Write
DROP POLICY IF EXISTS "tramds_provinces_public_read" ON public.tramds_provinces;
CREATE POLICY "tramds_provinces_public_read"
  ON public.tramds_provinces FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "tramds_provinces_root_write" ON public.tramds_provinces;
CREATE POLICY "tramds_provinces_root_write"
  ON public.tramds_provinces FOR ALL TO authenticated
  USING (public.tramds_is_root_admin()) WITH CHECK (public.tramds_is_root_admin());

DROP POLICY IF EXISTS "tramds_wards_public_read" ON public.tramds_wards;
CREATE POLICY "tramds_wards_public_read"
  ON public.tramds_wards FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS "tramds_wards_admin_write" ON public.tramds_wards;
CREATE POLICY "tramds_wards_admin_write"
  ON public.tramds_wards FOR ALL TO authenticated
  USING (public.tramds_is_admin_for_province(province_id))
  WITH CHECK (public.tramds_is_admin_for_province(province_id));

-- tramds_admin_profiles: Self-read or Root Admin full control
DROP POLICY IF EXISTS "tramds_admin_profiles_self_or_root" ON public.tramds_admin_profiles;
CREATE POLICY "tramds_admin_profiles_self_or_root"
  ON public.tramds_admin_profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.tramds_is_root_admin());

DROP POLICY IF EXISTS "tramds_admin_profiles_root_manage" ON public.tramds_admin_profiles;
CREATE POLICY "tramds_admin_profiles_root_manage"
  ON public.tramds_admin_profiles FOR ALL TO authenticated
  USING (public.tramds_is_root_admin()) WITH CHECK (public.tramds_is_root_admin());

-- tramds_stations: Public reads active stations; Owner updates on_duty; Local/Root Admin manages scoped province
DROP POLICY IF EXISTS "tramds_stations_public_read" ON public.tramds_stations;
CREATE POLICY "tramds_stations_public_read"
  ON public.tramds_stations FOR SELECT TO anon, authenticated
  USING (status = 'active' OR owner_user_id = auth.uid() OR public.tramds_is_admin_for_province(province_id));

DROP POLICY IF EXISTS "tramds_stations_owner_toggle" ON public.tramds_stations;
CREATE POLICY "tramds_stations_owner_toggle"
  ON public.tramds_stations FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "tramds_stations_admin_manage" ON public.tramds_stations;
CREATE POLICY "tramds_stations_admin_manage"
  ON public.tramds_stations FOR ALL TO authenticated
  USING (public.tramds_is_admin_for_province(province_id))
  WITH CHECK (public.tramds_is_admin_for_province(province_id));

-- tramds_source_candidates: Province-scoped Admin & Root Admin ONLY
DROP POLICY IF EXISTS "tramds_sources_admin_only" ON public.tramds_source_candidates;
CREATE POLICY "tramds_sources_admin_only"
  ON public.tramds_source_candidates FOR ALL TO authenticated
  USING (public.tramds_is_admin_for_province(province_id))
  WITH CHECK (public.tramds_is_admin_for_province(province_id));

-- tramds_station_claims: Admin & Root Admin ONLY (submitted via Fastify API service_role)
DROP POLICY IF EXISTS "tramds_claims_admin_only" ON public.tramds_station_claims;
CREATE POLICY "tramds_claims_admin_only"
  ON public.tramds_station_claims FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tramds_stations s
      WHERE s.id = station_id AND public.tramds_is_admin_for_province(s.province_id)
    )
  );

-- tramds_voice_requests: Root Admin read-only audit
DROP POLICY IF EXISTS "tramds_voice_requests_root_read" ON public.tramds_voice_requests;
CREATE POLICY "tramds_voice_requests_root_read"
  ON public.tramds_voice_requests FOR SELECT TO authenticated
  USING (public.tramds_is_root_admin());

-- tramds_unmet_demands: Province-scoped Admin & Root Admin read/update
DROP POLICY IF EXISTS "tramds_unmet_demands_admin_only" ON public.tramds_unmet_demands;
CREATE POLICY "tramds_unmet_demands_admin_only"
  ON public.tramds_unmet_demands FOR ALL TO authenticated
  USING (province_id IS NULL AND public.tramds_is_root_admin() OR public.tramds_is_admin_for_province(province_id));

-- tramds_call_sessions: Completely locked to service_role (zero direct client read/write)
DROP POLICY IF EXISTS "tramds_call_sessions_deny_all" ON public.tramds_call_sessions;
CREATE POLICY "tramds_call_sessions_deny_all"
  ON public.tramds_call_sessions FOR ALL TO anon, authenticated
  USING (FALSE) WITH CHECK (FALSE);

-- tramds_station_reviews: Public reads published reviews; writes strictly via API service_role
DROP POLICY IF EXISTS "tramds_reviews_public_read" ON public.tramds_station_reviews;
CREATE POLICY "tramds_reviews_public_read"
  ON public.tramds_station_reviews FOR SELECT TO anon, authenticated
  USING (status = 'published');
