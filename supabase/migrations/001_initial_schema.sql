-- ============================================================================
-- TRẠM DÂN SINH (tramdansinh.vn) - MIGRATION 001: INITIAL POSTGIS SCHEMA
-- Prefix Policy: 100% tables MUST use the `tramds_` prefix to isolate from
-- other projects sharing the same Supabase PostgreSQL database.
-- ============================================================================

-- 1. Required Extensions (Supabase installs extensions into `extensions` schema)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
SET search_path TO public, extensions;

-- 2. Helper Trigger Function: keep updated_at fresh
CREATE OR REPLACE FUNCTION public.tramds_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 3. Helper Trigger Function: keep PostGIS GEOGRAPHY point synced with lat/lng
CREATE OR REPLACE FUNCTION public.tramds_sync_location_geog()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  IF NEW.lat IS NOT NULL AND NEW.lng IS NOT NULL THEN
    NEW.location = ST_SetSRID(ST_MakePoint(NEW.lng, NEW.lat), 4326)::geography;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.tramds_sync_ward_geom()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  IF NEW.center_lat IS NOT NULL AND NEW.center_lng IS NOT NULL THEN
    NEW.geom = ST_SetSRID(ST_MakePoint(NEW.center_lng, NEW.center_lat), 4326)::geography;
  END IF;
  RETURN NEW;
END;
$$;

-- ============================================================================
-- TABLE 1: tramds_provinces (34 tỉnh/thành phố Việt Nam)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_provinces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(16) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  region VARCHAR(64) NOT NULL,
  center_lat DOUBLE PRECISION NOT NULL CHECK (center_lat BETWEEN 8.18 AND 23.40),
  center_lng DOUBLE PRECISION NOT NULL CHECK (center_lng BETWEEN 102.14 AND 109.50),
  ward_count INTEGER NOT NULL DEFAULT 0 CHECK (ward_count >= 0),
  is_phase1_launch BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_provinces_slug
  ON public.tramds_provinces (slug);

DROP TRIGGER IF EXISTS trg_tramds_provinces_updated_at ON public.tramds_provinces;
CREATE TRIGGER trg_tramds_provinces_updated_at
  BEFORE UPDATE ON public.tramds_provinces
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 2: tramds_wards (3.321 xã/phường + tra cứu tên cũ -> tên mới)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_wards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  province_id UUID NOT NULL REFERENCES public.tramds_provinces(id) ON DELETE CASCADE,
  code VARCHAR(32) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL,
  name VARCHAR(160) NOT NULL,
  ward_type VARCHAR(32) NOT NULL DEFAULT 'Phường',
  legacy_names TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  legacy_district VARCHAR(120),
  merger_note TEXT,
  center_lat DOUBLE PRECISION NOT NULL CHECK (center_lat BETWEEN 8.18 AND 23.40),
  center_lng DOUBLE PRECISION NOT NULL CHECK (center_lng BETWEEN 102.14 AND 109.50),
  geom GEOGRAPHY(POINT, 4326) NOT NULL,
  flood_risk_level SMALLINT NOT NULL DEFAULT 1 CHECK (flood_risk_level IN (1, 2, 3)),
  emergency_contacts JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_faq JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_tramds_wards_province_slug UNIQUE (province_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_tramds_wards_geom
  ON public.tramds_wards USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_tramds_wards_legacy_names
  ON public.tramds_wards USING GIN (legacy_names);
CREATE INDEX IF NOT EXISTS idx_tramds_wards_province_slug
  ON public.tramds_wards (province_id, slug);

DROP TRIGGER IF EXISTS trg_tramds_wards_geom ON public.tramds_wards;
CREATE TRIGGER trg_tramds_wards_geom
  BEFORE INSERT OR UPDATE ON public.tramds_wards
  FOR EACH ROW EXECUTE FUNCTION public.tramds_sync_ward_geom();

DROP TRIGGER IF EXISTS trg_tramds_wards_updated_at ON public.tramds_wards;
CREATE TRIGGER trg_tramds_wards_updated_at
  BEFORE UPDATE ON public.tramds_wards
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 3: tramds_iot_stations (Trạm cảm biến mực nước ESP32/MQTT - Phase 2 ready)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_iot_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  ward_id UUID REFERENCES public.tramds_wards(id) ON DELETE SET NULL,
  road_name VARCHAR(200) NOT NULL,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 8.18 AND 23.40),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 102.14 AND 109.50),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  warning_threshold_cm NUMERIC(6,2) NOT NULL DEFAULT 10.0,
  danger_threshold_cm NUMERIC(6,2) NOT NULL DEFAULT 20.0,
  critical_threshold_cm NUMERIC(6,2) NOT NULL DEFAULT 35.0,
  api_key_hash TEXT NOT NULL,
  hmac_secret_ref VARCHAR(120) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'maintenance', 'offline')),
  battery_mv INTEGER,
  last_water_level_cm NUMERIC(6,2),
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_iot_stations_location
  ON public.tramds_iot_stations USING GIST (location);

DROP TRIGGER IF EXISTS trg_tramds_iot_stations_geog ON public.tramds_iot_stations;
CREATE TRIGGER trg_tramds_iot_stations_geog
  BEFORE INSERT OR UPDATE ON public.tramds_iot_stations
  FOR EACH ROW EXECUTE FUNCTION public.tramds_sync_location_geog();

DROP TRIGGER IF EXISTS trg_tramds_iot_stations_updated_at ON public.tramds_iot_stations;
CREATE TRIGGER trg_tramds_iot_stations_updated_at
  BEFORE UPDATE ON public.tramds_iot_stations
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 4: tramds_iot_water_readings (Chuỗi thời gian mực nước từng cm)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_iot_water_readings (
  id BIGSERIAL PRIMARY KEY,
  station_id UUID NOT NULL REFERENCES public.tramds_iot_stations(id) ON DELETE CASCADE,
  water_level_cm NUMERIC(6,2) NOT NULL CHECK (water_level_cm >= 0 AND water_level_cm <= 400),
  rainfall_mm_h NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (rainfall_mm_h >= 0),
  battery_mv INTEGER,
  signal_rssi INTEGER,
  computed_severity SMALLINT NOT NULL DEFAULT 0 CHECK (computed_severity IN (0, 1, 2, 3)),
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_iot_readings_station_time
  ON public.tramds_iot_water_readings (station_id, recorded_at DESC);

-- ============================================================================
-- TABLE 5: tramds_incidents (Điểm ngập, đào đường, kẹt xe, mất điện/nước)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category VARCHAR(32) NOT NULL CHECK (
    category IN ('flood', 'roadwork', 'traffic_jam', 'power_outage', 'water_outage')
  ),
  severity SMALLINT NOT NULL CHECK (severity IN (1, 2, 3)),
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 8.18 AND 23.40),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 102.14 AND 109.50),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  address_text VARCHAR(240) NOT NULL DEFAULT '',
  ward_id UUID REFERENCES public.tramds_wards(id) ON DELETE SET NULL,
  image_url TEXT,
  image_path TEXT,
  image_purged_at TIMESTAMPTZ,
  base_confidence NUMERIC(5,2) NOT NULL DEFAULT 50.0 CHECK (base_confidence BETWEEN 0 AND 100),
  confidence_score NUMERIC(5,2) NOT NULL DEFAULT 50.0 CHECK (confidence_score BETWEEN 0 AND 100),
  confirmations_count INTEGER NOT NULL DEFAULT 1 CHECK (confirmations_count >= 0),
  denials_count INTEGER NOT NULL DEFAULT 0 CHECK (denials_count >= 0),
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'resolved', 'expired', 'hidden')
  ),
  source_type VARCHAR(24) NOT NULL DEFAULT 'community' CHECK (
    source_type IN ('community', 'iot_sensor', 'official')
  ),
  reporter_device_hash VARCHAR(128) NOT NULL,
  iot_station_id UUID REFERENCES public.tramds_iot_stations(id) ON DELETE SET NULL,
  water_depth_cm NUMERIC(6,2),
  last_confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_incidents_location
  ON public.tramds_incidents USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_tramds_incidents_active_lookup
  ON public.tramds_incidents (status, expires_at DESC, confidence_score DESC);
CREATE INDEX IF NOT EXISTS idx_tramds_incidents_ward
  ON public.tramds_incidents (ward_id, status);
CREATE INDEX IF NOT EXISTS idx_tramds_incidents_ttl_purge
  ON public.tramds_incidents (created_at)
  WHERE image_path IS NOT NULL AND image_purged_at IS NULL;

DROP TRIGGER IF EXISTS trg_tramds_incidents_geog ON public.tramds_incidents;
CREATE TRIGGER trg_tramds_incidents_geog
  BEFORE INSERT OR UPDATE ON public.tramds_incidents
  FOR EACH ROW EXECUTE FUNCTION public.tramds_sync_location_geog();

DROP TRIGGER IF EXISTS trg_tramds_incidents_updated_at ON public.tramds_incidents;
CREATE TRIGGER trg_tramds_incidents_updated_at
  BEFORE UPDATE ON public.tramds_incidents
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 6: tramds_incident_votes (Chống spam 1 thiết bị / 1 sự cố)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_incident_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.tramds_incidents(id) ON DELETE CASCADE,
  device_hash VARCHAR(128) NOT NULL,
  vote_type VARCHAR(16) NOT NULL CHECK (vote_type IN ('confirm', 'deny', 'resolved')),
  voter_lat DOUBLE PRECISION CHECK (voter_lat IS NULL OR (voter_lat BETWEEN 8.18 AND 23.40)),
  voter_lng DOUBLE PRECISION CHECK (voter_lng IS NULL OR (voter_lng BETWEEN 102.14 AND 109.50)),
  voter_location GEOGRAPHY(POINT, 4326),
  distance_meters INTEGER,
  weight NUMERIC(4,2) NOT NULL DEFAULT 0.15,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_tramds_incident_votes_device UNIQUE (incident_id, device_hash)
);

CREATE INDEX IF NOT EXISTS idx_tramds_incident_votes_incident
  ON public.tramds_incident_votes (incident_id, created_at DESC);

-- ============================================================================
-- TABLE 7: tramds_service_providers (Trạm Gọi Thợ & Cứu hộ 3km - 8 nhóm dịch vụ)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_service_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(140) NOT NULL UNIQUE,
  display_name VARCHAR(160) NOT NULL,
  owner_name VARCHAR(120) NOT NULL,
  service_category VARCHAR(36) NOT NULL CHECK (
    service_category IN (
      'flood_rescue',
      'plumbing_electrical',
      'ac_repair',
      'locksmith',
      'drain_septic',
      'gas_water_delivery',
      'home_waterproofing',
      'night_pharmacy'
    )
  ),
  secondary_categories TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  province_id UUID NOT NULL REFERENCES public.tramds_provinces(id) ON DELETE RESTRICT,
  ward_id UUID REFERENCES public.tramds_wards(id) ON DELETE SET NULL,
  address_text VARCHAR(240) NOT NULL,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 8.18 AND 23.40),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 102.14 AND 109.50),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  service_radius_km NUMERIC(4,1) NOT NULL DEFAULT 3.0 CHECK (service_radius_km > 0 AND service_radius_km <= 30),
  price_min INTEGER NOT NULL CHECK (price_min >= 0),
  price_max INTEGER NOT NULL CHECK (price_max >= price_min),
  price_unit VARCHAR(40) NOT NULL DEFAULT 'VNĐ/lượt',
  price_note VARCHAR(240),
  phone_encrypted TEXT NOT NULL, -- AES-256-GCM ciphertext; column-revoked from anon/authenticated
  phone_masked VARCHAR(24) NOT NULL,
  zalo_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_24_7 BOOLEAN NOT NULL DEFAULT FALSE,
  operating_hours VARCHAR(80) NOT NULL DEFAULT '06:00 - 22:00',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  subscription_tier VARCHAR(24) NOT NULL DEFAULT 'free' CHECK (
    subscription_tier IN ('free', 'verified_basic', 'verified_pro', 'hyperlocal_ads')
  ),
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 5.00 CHECK (rating_avg BETWEEN 0 AND 5),
  reviews_count INTEGER NOT NULL DEFAULT 0 CHECK (reviews_count >= 0),
  total_calls INTEGER NOT NULL DEFAULT 0 CHECK (total_calls >= 0),
  response_time_mins SMALLINT NOT NULL DEFAULT 15 CHECK (response_time_mins BETWEEN 5 AND 180),
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_providers_location
  ON public.tramds_service_providers USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_tramds_providers_category_status
  ON public.tramds_service_providers (status, service_category, is_verified DESC);
CREATE INDEX IF NOT EXISTS idx_tramds_providers_ward
  ON public.tramds_service_providers (ward_id, service_category);

DROP TRIGGER IF EXISTS trg_tramds_providers_geog ON public.tramds_service_providers;
CREATE TRIGGER trg_tramds_providers_geog
  BEFORE INSERT OR UPDATE ON public.tramds_service_providers
  FOR EACH ROW EXECUTE FUNCTION public.tramds_sync_location_geog();

DROP TRIGGER IF EXISTS trg_tramds_providers_updated_at ON public.tramds_service_providers;
CREATE TRIGGER trg_tramds_providers_updated_at
  BEFORE UPDATE ON public.tramds_service_providers
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 8: tramds_call_sessions (Phiên mở số chống scrape & xác thực đánh giá)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_call_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.tramds_service_providers(id) ON DELETE CASCADE,
  device_hash VARCHAR(128) NOT NULL,
  ip_hash VARCHAR(128) NOT NULL,
  caller_lat DOUBLE PRECISION,
  caller_lng DOUBLE PRECISION,
  turnstile_verified BOOLEAN NOT NULL DEFAULT FALSE,
  review_token_hash VARCHAR(128) NOT NULL UNIQUE,
  review_submitted BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '72 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_call_sessions_provider
  ON public.tramds_call_sessions (provider_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tramds_call_sessions_rate
  ON public.tramds_call_sessions (device_hash, created_at DESC);

-- ============================================================================
-- TABLE 9: tramds_provider_reviews (Verified Call-to-Review)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_provider_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID NOT NULL REFERENCES public.tramds_service_providers(id) ON DELETE CASCADE,
  call_session_id UUID NOT NULL UNIQUE REFERENCES public.tramds_call_sessions(id) ON DELETE RESTRICT,
  device_hash VARCHAR(128) NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  price_fairness BOOLEAN NOT NULL DEFAULT TRUE,
  arrived_on_time BOOLEAN NOT NULL DEFAULT TRUE,
  actual_price_paid INTEGER CHECK (actual_price_paid IS NULL OR actual_price_paid >= 0),
  comment TEXT NOT NULL,
  is_verified_call BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'flagged', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_reviews_provider
  ON public.tramds_provider_reviews (provider_id, status, created_at DESC);

-- Trigger: keep tramds_service_providers rating_avg and reviews_count synchronized
CREATE OR REPLACE FUNCTION public.tramds_recalculate_provider_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_provider_id UUID;
BEGIN
  target_provider_id := COALESCE(NEW.provider_id, OLD.provider_id);

  UPDATE public.tramds_service_providers p
  SET
    reviews_count = COALESCE(agg.cnt, 0),
    rating_avg = COALESCE(ROUND(agg.avg_rating::numeric, 2), 5.00)
  FROM (
    SELECT
      COUNT(*)::INTEGER AS cnt,
      AVG(rating)::DOUBLE PRECISION AS avg_rating
    FROM public.tramds_provider_reviews
    WHERE provider_id = target_provider_id
      AND status = 'published'
  ) agg
  WHERE p.id = target_provider_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_tramds_reviews_recalc ON public.tramds_provider_reviews;
CREATE TRIGGER trg_tramds_reviews_recalc
  AFTER INSERT OR UPDATE OR DELETE ON public.tramds_provider_reviews
  FOR EACH ROW EXECUTE FUNCTION public.tramds_recalculate_provider_rating();

-- ============================================================================
-- TABLE 10: tramds_utility_schedules (Lịch cắt điện, cắt nước, đỉnh triều cường)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_utility_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  province_id UUID NOT NULL REFERENCES public.tramds_provinces(id) ON DELETE CASCADE,
  ward_id UUID REFERENCES public.tramds_wards(id) ON DELETE CASCADE,
  schedule_type VARCHAR(24) NOT NULL CHECK (
    schedule_type IN ('power_outage', 'water_outage', 'tidal_peak')
  ),
  title VARCHAR(200) NOT NULL,
  affected_area TEXT NOT NULL,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  peak_level_cm NUMERIC(6,2),
  source_name VARCHAR(120) NOT NULL,
  source_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_tramds_schedule_window CHECK (end_time >= start_time)
);

CREATE INDEX IF NOT EXISTS idx_tramds_schedules_ward_time
  ON public.tramds_utility_schedules (ward_id, start_time ASC);
CREATE INDEX IF NOT EXISTS idx_tramds_schedules_province_type
  ON public.tramds_utility_schedules (province_id, schedule_type, start_time ASC);

DROP TRIGGER IF EXISTS trg_tramds_schedules_updated_at ON public.tramds_utility_schedules;
CREATE TRIGGER trg_tramds_schedules_updated_at
  BEFORE UPDATE ON public.tramds_utility_schedules
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 11: tramds_partner_leads (Chấm điểm Lead Thợ & Trạm trưởng Địa bàn)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_partner_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_type VARCHAR(24) NOT NULL CHECK (lead_type IN ('provider', 'station_chief')),
  full_name VARCHAR(120) NOT NULL,
  phone_encrypted TEXT NOT NULL,
  phone_masked VARCHAR(24) NOT NULL,
  province_slug VARCHAR(80) NOT NULL,
  ward_slug VARCHAR(120) NOT NULL DEFAULT '',
  service_category VARCHAR(36),
  has_physical_shop BOOLEAN NOT NULL DEFAULT FALSE,
  years_experience SMALLINT NOT NULL DEFAULT 0,
  response_speed_mins SMALLINT,
  lead_score SMALLINT NOT NULL DEFAULT 0 CHECK (lead_score BETWEEN 0 AND 100),
  lead_tier VARCHAR(16) NOT NULL DEFAULT 'cold' CHECK (lead_tier IN ('hot', 'warm', 'cold')),
  notes TEXT NOT NULL DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'new' CHECK (
    status IN ('new', 'contacted', 'verified', 'rejected', 'waitlisted')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_partner_leads_tier
  ON public.tramds_partner_leads (lead_tier, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_tramds_partner_leads_updated_at ON public.tramds_partner_leads;
CREATE TRIGGER trg_tramds_partner_leads_updated_at
  BEFORE UPDATE ON public.tramds_partner_leads
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();
