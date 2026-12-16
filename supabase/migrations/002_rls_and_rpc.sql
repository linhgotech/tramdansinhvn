-- ============================================================================
-- TRẠM DÂN SINH (tramdansinh.vn) - MIGRATION 002: ZERO-TRUST RLS & POSTGIS RPCS
-- 100% tramds_* tables MUST enforce Row-Level Security + Column Privilege Isolation
-- ============================================================================

-- 1. Enable RLS on ALL 11 tramds_* tables
SET search_path TO public, extensions;
ALTER TABLE public.tramds_provinces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_wards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_iot_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_iot_water_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_incident_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_service_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_call_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_provider_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_utility_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_partner_leads ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. Zero-Trust Column-Level Isolation (Prevent anon/authenticated scraping)
-- ============================================================================

-- Revoke broad access on sensitive tables before granting minimal safe columns
REVOKE ALL ON public.tramds_service_providers FROM anon, authenticated;
GRANT SELECT (
  id, slug, display_name, owner_name, service_category, secondary_categories,
  province_id, ward_id, address_text, lat, lng, service_radius_km,
  price_min, price_max, price_unit, price_note, phone_masked,
  zalo_enabled, is_24_7, operating_hours, is_verified, verified_at,
  subscription_tier, rating_avg, reviews_count, total_calls, response_time_mins,
  status, created_at, updated_at
) ON public.tramds_service_providers TO anon, authenticated;
-- NOTE: `phone_encrypted` is strictly excluded from anon & authenticated!

REVOKE ALL ON public.tramds_iot_stations FROM anon, authenticated;
GRANT SELECT (
  id, station_code, name, ward_id, road_name, lat, lng,
  warning_threshold_cm, danger_threshold_cm, critical_threshold_cm,
  status, battery_mv, last_water_level_cm, last_seen_at
) ON public.tramds_iot_stations TO anon, authenticated;
-- NOTE: `api_key_hash` and `hmac_secret_ref` are strictly excluded!

REVOKE ALL ON public.tramds_incidents FROM anon, authenticated;
GRANT SELECT (
  id, category, severity, title, description, lat, lng, address_text, ward_id,
  image_url, base_confidence, confidence_score, confirmations_count, denials_count,
  status, source_type, iot_station_id, water_depth_cm,
  last_confirmed_at, expires_at, created_at, updated_at
) ON public.tramds_incidents TO anon, authenticated;
-- NOTE: `reporter_device_hash` is excluded from public reads!

REVOKE ALL ON public.tramds_provider_reviews FROM anon, authenticated;
GRANT SELECT (
  id, provider_id, rating, price_fairness, arrived_on_time,
  actual_price_paid, comment, is_verified_call, status, created_at
) ON public.tramds_provider_reviews TO anon, authenticated;

-- Completely lock internal/private tables from direct client access
REVOKE ALL ON public.tramds_incident_votes FROM anon, authenticated;
REVOKE ALL ON public.tramds_call_sessions FROM anon, authenticated;
REVOKE ALL ON public.tramds_partner_leads FROM anon, authenticated;

-- ============================================================================
-- 3. RLS Policies (Public Read-Only for safe rows; all Writes via service_role API)
-- ============================================================================

DROP POLICY IF EXISTS "tramds_provinces_public_read" ON public.tramds_provinces;
CREATE POLICY "tramds_provinces_public_read"
  ON public.tramds_provinces FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "tramds_wards_public_read" ON public.tramds_wards;
CREATE POLICY "tramds_wards_public_read"
  ON public.tramds_wards FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "tramds_iot_stations_public_read" ON public.tramds_iot_stations;
CREATE POLICY "tramds_iot_stations_public_read"
  ON public.tramds_iot_stations FOR SELECT
  TO anon, authenticated
  USING (status IN ('active', 'maintenance'));

DROP POLICY IF EXISTS "tramds_iot_readings_public_read" ON public.tramds_iot_water_readings;
CREATE POLICY "tramds_iot_readings_public_read"
  ON public.tramds_iot_water_readings FOR SELECT
  TO anon, authenticated
  USING (recorded_at >= NOW() - INTERVAL '7 days');

DROP POLICY IF EXISTS "tramds_incidents_public_active_read" ON public.tramds_incidents;
CREATE POLICY "tramds_incidents_public_active_read"
  ON public.tramds_incidents FOR SELECT
  TO anon, authenticated
  USING (
    status = 'active'
    AND expires_at > NOW()
    AND confidence_score >= 25
  );

DROP POLICY IF EXISTS "tramds_providers_public_active_read" ON public.tramds_service_providers;
CREATE POLICY "tramds_providers_public_active_read"
  ON public.tramds_service_providers FOR SELECT
  TO anon, authenticated
  USING (status = 'active');

DROP POLICY IF EXISTS "tramds_reviews_public_published_read" ON public.tramds_provider_reviews;
CREATE POLICY "tramds_reviews_public_published_read"
  ON public.tramds_provider_reviews FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "tramds_schedules_public_read" ON public.tramds_utility_schedules;
CREATE POLICY "tramds_schedules_public_read"
  ON public.tramds_utility_schedules FOR SELECT
  TO anon, authenticated
  USING (end_time >= NOW() - INTERVAL '2 days');

-- Deny-all explicit policies for internal tables (defense-in-depth alongside REVOKE)
DROP POLICY IF EXISTS "tramds_incident_votes_no_public" ON public.tramds_incident_votes;
CREATE POLICY "tramds_incident_votes_no_public"
  ON public.tramds_incident_votes FOR ALL
  TO anon, authenticated
  USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "tramds_call_sessions_no_public" ON public.tramds_call_sessions;
CREATE POLICY "tramds_call_sessions_no_public"
  ON public.tramds_call_sessions FOR ALL
  TO anon, authenticated
  USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "tramds_partner_leads_no_public" ON public.tramds_partner_leads;
CREATE POLICY "tramds_partner_leads_no_public"
  ON public.tramds_partner_leads FOR ALL
  TO anon, authenticated
  USING (FALSE) WITH CHECK (FALSE);

-- ============================================================================
-- 4. Safe Public Projection Views (security_invoker = true)
-- ============================================================================
CREATE OR REPLACE VIEW public.tramds_public_providers
WITH (security_invoker = true)
AS
SELECT
  id, slug, display_name, owner_name, service_category, secondary_categories,
  province_id, ward_id, address_text, lat, lng, service_radius_km,
  price_min, price_max, price_unit, price_note, phone_masked,
  zalo_enabled, is_24_7, operating_hours, is_verified,
  subscription_tier, rating_avg, reviews_count, total_calls, response_time_mins
FROM public.tramds_service_providers
WHERE status = 'active';

GRANT SELECT ON public.tramds_public_providers TO anon, authenticated;

-- ============================================================================
-- 5. Helper SQL Function: Half-life minutes (matches @tram-dan-sinh/shared)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.tramds_half_life_minutes(
  p_category TEXT,
  p_severity SMALLINT
)
RETURNS DOUBLE PRECISION
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_category = 'flood' AND p_severity = 1 THEN 45.0
    WHEN p_category = 'flood' AND p_severity = 2 THEN 90.0
    WHEN p_category = 'flood' AND p_severity = 3 THEN 150.0
    WHEN p_category = 'traffic_jam' THEN 35.0
    WHEN p_category = 'roadwork' THEN 720.0
    ELSE 180.0
  END;
$$;

-- ============================================================================
-- 6. RPC #1: get_nearby_incidents (PostGIS GIST + live Spatial-Temporal Decay)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_nearby_incidents(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_meters INTEGER DEFAULT 10000,
  p_category TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  category VARCHAR(32),
  severity SMALLINT,
  title VARCHAR(160),
  description TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  address_text VARCHAR(240),
  ward_id UUID,
  image_url TEXT,
  confidence_score NUMERIC(5,2),
  live_confidence_score NUMERIC(5,2),
  confirmations_count INTEGER,
  denials_count INTEGER,
  status VARCHAR(24),
  source_type VARCHAR(24),
  water_depth_cm NUMERIC(6,2),
  distance_meters INTEGER,
  last_confirmed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH origin AS (
    SELECT ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography AS geog
  ),
  scored AS (
    SELECT
      i.id,
      i.category,
      i.severity,
      i.title,
      i.description,
      i.lat,
      i.lng,
      i.address_text,
      i.ward_id,
      i.image_url,
      i.confidence_score,
      ROUND(
        LEAST(
          100.0,
          GREATEST(
            0.0,
            i.base_confidence::double precision * POWER(
              2.0,
              -(
                GREATEST(0.0, EXTRACT(EPOCH FROM (NOW() - i.last_confirmed_at)) / 60.0)
                / public.tramds_half_life_minutes(i.category, i.severity)
              )
            )
          )
        )::numeric,
        2
      ) AS live_confidence_score,
      i.confirmations_count,
      i.denials_count,
      i.status,
      i.source_type,
      i.water_depth_cm,
      ROUND(ST_Distance(i.location, o.geog))::INTEGER AS distance_meters,
      i.last_confirmed_at,
      i.expires_at,
      i.created_at
    FROM public.tramds_incidents i
    CROSS JOIN origin o
    WHERE i.status = 'active'
      AND i.expires_at > NOW()
      AND (p_category IS NULL OR i.category = p_category)
      AND ST_DWithin(i.location, o.geog, LEAST(GREATEST(p_radius_meters, 200), 50000))
  )
  SELECT *
  FROM scored
  WHERE live_confidence_score >= 25.0
  ORDER BY severity DESC, live_confidence_score DESC, distance_meters ASC
  LIMIT 250;
$$;

GRANT EXECUTE ON FUNCTION public.get_nearby_incidents(DOUBLE PRECISION, DOUBLE PRECISION, INTEGER, TEXT)
  TO anon, authenticated, service_role;

-- ============================================================================
-- 7. RPC #2: get_nearby_providers (PostGIS 3km provider finder, NEVER exposes phone_encrypted)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_nearby_providers(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_radius_meters INTEGER DEFAULT 3000,
  p_category TEXT DEFAULT NULL,
  p_verified_only BOOLEAN DEFAULT FALSE,
  p_limit INTEGER DEFAULT 20
)
RETURNS TABLE (
  id UUID,
  slug VARCHAR(140),
  display_name VARCHAR(160),
  owner_name VARCHAR(120),
  service_category VARCHAR(36),
  secondary_categories TEXT[],
  address_text VARCHAR(240),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  service_radius_km NUMERIC(4,1),
  price_min INTEGER,
  price_max INTEGER,
  price_unit VARCHAR(40),
  price_note VARCHAR(240),
  phone_masked VARCHAR(24),
  zalo_enabled BOOLEAN,
  is_24_7 BOOLEAN,
  operating_hours VARCHAR(80),
  is_verified BOOLEAN,
  subscription_tier VARCHAR(24),
  rating_avg NUMERIC(3,2),
  reviews_count INTEGER,
  total_calls INTEGER,
  response_time_mins SMALLINT,
  distance_meters INTEGER
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH origin AS (
    SELECT ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography AS geog
  )
  SELECT
    p.id,
    p.slug,
    p.display_name,
    p.owner_name,
    p.service_category,
    p.secondary_categories,
    p.address_text,
    p.lat,
    p.lng,
    p.service_radius_km,
    p.price_min,
    p.price_max,
    p.price_unit,
    p.price_note,
    p.phone_masked,
    p.zalo_enabled,
    p.is_24_7,
    p.operating_hours,
    p.is_verified,
    p.subscription_tier,
    p.rating_avg,
    p.reviews_count,
    p.total_calls,
    p.response_time_mins,
    ROUND(ST_Distance(p.location, o.geog))::INTEGER AS distance_meters
  FROM public.tramds_service_providers p
  CROSS JOIN origin o
  WHERE p.status = 'active'
    AND (NOT p_verified_only OR p.is_verified = TRUE)
    AND (
      p_category IS NULL
      OR p.service_category = p_category
      OR p_category = ANY(p.secondary_categories)
    )
    AND ST_DWithin(p.location, o.geog, LEAST(GREATEST(p_radius_meters, 300), 25000))
  ORDER BY
    CASE p.subscription_tier
      WHEN 'hyperlocal_ads' THEN 1
      WHEN 'verified_pro' THEN 2
      WHEN 'verified_basic' THEN 3
      ELSE 4
    END ASC,
    p.is_verified DESC,
    distance_meters ASC,
    p.rating_avg DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 50);
$$;

GRANT EXECUTE ON FUNCTION public.get_nearby_providers(DOUBLE PRECISION, DOUBLE PRECISION, INTEGER, TEXT, BOOLEAN, INTEGER)
  TO anon, authenticated, service_role;

-- ============================================================================
-- 8. RPC #3: confirm_incident_with_decay (Atomic GPS-weighted consensus vote)
-- Restricted to service_role (invoked through Fastify API after rate-limit & validation)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.confirm_incident_with_decay(
  p_incident_id UUID,
  p_device_hash TEXT,
  p_vote_type TEXT,
  p_voter_lat DOUBLE PRECISION DEFAULT NULL,
  p_voter_lng DOUBLE PRECISION DEFAULT NULL
)
RETURNS TABLE (
  incident_id UUID,
  previous_score NUMERIC(5,2),
  new_confidence_score NUMERIC(5,2),
  new_status VARCHAR(24),
  confirmations_count INTEGER,
  denials_count INTEGER,
  applied_weight NUMERIC(4,2),
  distance_meters INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_incident public.tramds_incidents%ROWTYPE;
  v_voter_geog GEOGRAPHY(POINT, 4326);
  v_dist_m INTEGER := NULL;
  v_weight NUMERIC(4,2) := 0.15;
  v_elapsed_mins DOUBLE PRECISION;
  v_half_life DOUBLE PRECISION;
  v_decayed DOUBLE PRECISION;
  v_delta DOUBLE PRECISION;
  v_new_score NUMERIC(5,2);
  v_new_status VARCHAR(24);
  v_new_expires TIMESTAMPTZ;
BEGIN
  IF p_vote_type NOT IN ('confirm', 'deny', 'resolved') THEN
    RAISE EXCEPTION 'INVALID_VOTE_TYPE' USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_incident
  FROM public.tramds_incidents
  WHERE id = p_incident_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INCIDENT_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF v_incident.status <> 'active' THEN
    RAISE EXCEPTION 'INCIDENT_NOT_ACTIVE' USING ERRCODE = '22023';
  END IF;

  IF p_voter_lat IS NOT NULL AND p_voter_lng IS NOT NULL THEN
    v_voter_geog := ST_SetSRID(ST_MakePoint(p_voter_lng, p_voter_lat), 4326)::geography;
    v_dist_m := ROUND(ST_Distance(v_incident.location, v_voter_geog))::INTEGER;
    IF v_dist_m <= 150 THEN
      v_weight := 1.00;
    ELSIF v_dist_m <= 500 THEN
      v_weight := 0.70;
    ELSIF v_dist_m <= 2000 THEN
      v_weight := 0.35;
    ELSE
      v_weight := 0.15;
    END IF;
  END IF;

  -- Enforce 1 device = 1 vote per incident (UNIQUE constraint raises 23505 on duplicate)
  INSERT INTO public.tramds_incident_votes (
    incident_id, device_hash, vote_type, voter_lat, voter_lng,
    voter_location, distance_meters, weight
  ) VALUES (
    p_incident_id, p_device_hash, p_vote_type, p_voter_lat, p_voter_lng,
    v_voter_geog, v_dist_m, v_weight
  );

  v_elapsed_mins := GREATEST(0.0, EXTRACT(EPOCH FROM (NOW() - v_incident.last_confirmed_at)) / 60.0);
  v_half_life := public.tramds_half_life_minutes(v_incident.category, v_incident.severity);
  v_decayed := LEAST(
    100.0,
    GREATEST(
      0.0,
      v_incident.base_confidence::double precision * POWER(2.0, -(v_elapsed_mins / v_half_life))
    )
  );

  IF p_vote_type = 'confirm' THEN
    v_delta := 18.0 * v_weight::double precision;
  ELSIF p_vote_type = 'resolved' THEN
    v_delta := -28.0 * v_weight::double precision;
  ELSE
    v_delta := -24.0 * v_weight::double precision;
  END IF;

  v_new_score := ROUND(LEAST(100.0, GREATEST(0.0, v_decayed + v_delta))::numeric, 2);

  IF v_new_score < 25.0 THEN
    v_new_status := CASE WHEN p_vote_type = 'confirm' THEN 'expired' ELSE 'resolved' END;
  ELSE
    v_new_status := 'active';
  END IF;

  v_new_expires := CASE
    WHEN p_vote_type = 'confirm' AND v_new_status = 'active'
      THEN GREATEST(v_incident.expires_at, NOW() + INTERVAL '60 minutes')
    ELSE v_incident.expires_at
  END;

  UPDATE public.tramds_incidents
  SET
    base_confidence = v_new_score,
    confidence_score = v_new_score,
    status = v_new_status,
    confirmations_count = confirmations_count + CASE WHEN p_vote_type = 'confirm' THEN 1 ELSE 0 END,
    denials_count = denials_count + CASE WHEN p_vote_type IN ('deny', 'resolved') THEN 1 ELSE 0 END,
    last_confirmed_at = CASE WHEN p_vote_type = 'confirm' THEN NOW() ELSE last_confirmed_at END,
    expires_at = v_new_expires
  WHERE id = p_incident_id
  RETURNING
    tramds_incidents.id,
    v_incident.confidence_score,
    tramds_incidents.confidence_score,
    tramds_incidents.status,
    tramds_incidents.confirmations_count,
    tramds_incidents.denials_count,
    v_weight,
    v_dist_m
  INTO
    incident_id,
    previous_score,
    new_confidence_score,
    new_status,
    confirmations_count,
    denials_count,
    applied_weight,
    distance_meters;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_incident_with_decay(UUID, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_incident_with_decay(UUID, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION)
  TO service_role;
