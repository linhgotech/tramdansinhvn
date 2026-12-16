-- ============================================================================
-- TRẠM DÂN SINH v2.0 (Voice-First & Hyper-Local Station Engine)
-- MIGRATION 001: CLEANUP OBSOLETE V1 `tramds_*` TABLES + CORE POSTGIS SCHEMA
-- Prefix Policy: 100% tables carry `tramds_` prefix for safe shared-DB isolation.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 0. Cleanly drop obsolete V1.0 tables/views/RPCs (strictly scoped to tramds_*)
-- ----------------------------------------------------------------------------
DROP VIEW IF EXISTS public.tramds_public_providers CASCADE;
DROP FUNCTION IF EXISTS public.get_nearby_incidents(DOUBLE PRECISION, DOUBLE PRECISION, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.get_nearby_providers(DOUBLE PRECISION, DOUBLE PRECISION, INTEGER, TEXT, BOOLEAN, INTEGER);
DROP FUNCTION IF EXISTS public.confirm_incident_with_decay(UUID, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION);
DROP FUNCTION IF EXISTS public.get_expired_incident_images(INTEGER, INTEGER);
DROP FUNCTION IF EXISTS public.tramds_housekeeping_expire_incidents();

DROP TABLE IF EXISTS public.tramds_incident_votes CASCADE;
DROP TABLE IF EXISTS public.tramds_incidents CASCADE;
DROP TABLE IF EXISTS public.tramds_iot_water_readings CASCADE;
DROP TABLE IF EXISTS public.tramds_iot_stations CASCADE;
DROP TABLE IF EXISTS public.tramds_provider_reviews CASCADE;
DROP TABLE IF EXISTS public.tramds_service_providers CASCADE;
DROP TABLE IF EXISTS public.tramds_utility_schedules CASCADE;
DROP TABLE IF EXISTS public.tramds_partner_leads CASCADE;

-- Drop old V1 call_sessions if it had provider_id instead of station_id
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tramds_call_sessions' AND column_name = 'provider_id'
  ) THEN
    DROP TABLE public.tramds_call_sessions CASCADE;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 1. Shared Trigger Helpers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tramds_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_provinces_slug ON public.tramds_provinces (slug);

DROP TRIGGER IF EXISTS trg_tramds_provinces_updated_at ON public.tramds_provinces;
CREATE TRIGGER trg_tramds_provinces_updated_at
  BEFORE UPDATE ON public.tramds_provinces
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 2: tramds_wards (3.321 xã/phường + legacy_names + PostGIS geom)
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_tramds_wards_province_slug UNIQUE (province_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_tramds_wards_geom ON public.tramds_wards USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_tramds_wards_legacy ON public.tramds_wards USING GIN (legacy_names);

DROP TRIGGER IF EXISTS trg_tramds_wards_geom ON public.tramds_wards;
CREATE TRIGGER trg_tramds_wards_geom
  BEFORE INSERT OR UPDATE ON public.tramds_wards
  FOR EACH ROW EXECUTE FUNCTION public.tramds_sync_ward_geom();

DROP TRIGGER IF EXISTS trg_tramds_wards_updated_at ON public.tramds_wards;
CREATE TRIGGER trg_tramds_wards_updated_at
  BEFORE UPDATE ON public.tramds_wards
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 3: tramds_admin_profiles (RBAC: root_admin & local_admin theo tỉnh)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_admin_profiles (
  user_id UUID PRIMARY KEY,
  email VARCHAR(180) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  role VARCHAR(24) NOT NULL CHECK (role IN ('root_admin', 'local_admin')),
  assigned_province_ids UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_admin_profiles_role
  ON public.tramds_admin_profiles (role, is_active);

DROP TRIGGER IF EXISTS trg_tramds_admin_profiles_updated_at ON public.tramds_admin_profiles;
CREATE TRIGGER trg_tramds_admin_profiles_updated_at
  BEFORE UPDATE ON public.tramds_admin_profiles
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 4: tramds_stations (2-Tier Hyper-Local Station Engine)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(160) NOT NULL UNIQUE,
  display_name VARCHAR(160) NOT NULL,
  category VARCHAR(36) NOT NULL CHECK (
    category IN (
      'vehicle_rescue',
      'electrical_ac',
      'lock_drain',
      'night_pharmacy',
      'gas_water_essentials',
      'late_night_food_services'
    )
  ),
  tier VARCHAR(24) NOT NULL DEFAULT 'community_listed' CHECK (
    tier IN ('verified_anchor', 'community_listed')
  ),
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'monitoring', 'suspended')
  ),
  trust_score SMALLINT NOT NULL DEFAULT 50 CHECK (trust_score BETWEEN 0 AND 100),
  monitoring_tier VARCHAR(16) NOT NULL DEFAULT 'hot' CHECK (
    monitoring_tier IN ('hot', 'stable', 'cold')
  ),
  anchor_mode VARCHAR(24) NOT NULL DEFAULT 'fixed' CHECK (
    anchor_mode IN ('fixed', 'on_duty_enabled')
  ),
  is_on_duty BOOLEAN NOT NULL DEFAULT FALSE,
  province_id UUID NOT NULL REFERENCES public.tramds_provinces(id) ON DELETE RESTRICT,
  ward_id UUID REFERENCES public.tramds_wards(id) ON DELETE SET NULL,
  address_text VARCHAR(240) NOT NULL,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 8.18 AND 23.40),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 102.14 AND 109.50),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  service_radius_m INTEGER NOT NULL DEFAULT 4000 CHECK (service_radius_m BETWEEN 500 AND 25000),
  operating_hours JSONB NOT NULL DEFAULT '{"label":"07:00 - 22:00"}'::jsonb,
  is_late_night BOOLEAN NOT NULL DEFAULT FALSE,
  price_min INTEGER NOT NULL DEFAULT 0 CHECK (price_min >= 0),
  price_max INTEGER NOT NULL DEFAULT 0 CHECK (price_max >= price_min),
  price_note VARCHAR(240),
  phone_encrypted TEXT NOT NULL, -- AES-256-GCM ciphertext; strictly column-revoked from anon/authenticated
  phone_masked VARCHAR(24) NOT NULL,
  source_origin VARCHAR(64) NOT NULL DEFAULT 'admin_verified',
  owner_user_id UUID,
  reviews_count INTEGER NOT NULL DEFAULT 0 CHECK (reviews_count >= 0),
  helpful_rate NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (helpful_rate BETWEEN 0 AND 100),
  total_calls INTEGER NOT NULL DEFAULT 0 CHECK (total_calls >= 0),
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_stations_location
  ON public.tramds_stations USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_tramds_stations_match_rank
  ON public.tramds_stations (status, category, tier, is_on_duty DESC, trust_score DESC);
CREATE INDEX IF NOT EXISTS idx_tramds_stations_monitoring
  ON public.tramds_stations (monitoring_tier, last_verified_at ASC);
CREATE INDEX IF NOT EXISTS idx_tramds_stations_province
  ON public.tramds_stations (province_id, ward_id);

DROP TRIGGER IF EXISTS trg_tramds_stations_geog ON public.tramds_stations;
CREATE TRIGGER trg_tramds_stations_geog
  BEFORE INSERT OR UPDATE ON public.tramds_stations
  FOR EACH ROW EXECUTE FUNCTION public.tramds_sync_location_geog();

DROP TRIGGER IF EXISTS trg_tramds_stations_updated_at ON public.tramds_stations;
CREATE TRIGGER trg_tramds_stations_updated_at
  BEFORE UPDATE ON public.tramds_stations
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 5: tramds_source_candidates (Hàng đợi nguồn OSM + Admin Quick-Import)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_source_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name VARCHAR(180) NOT NULL,
  category VARCHAR(36) NOT NULL CHECK (
    category IN (
      'vehicle_rescue',
      'electrical_ac',
      'lock_drain',
      'night_pharmacy',
      'gas_water_essentials',
      'late_night_food_services'
    )
  ),
  province_id UUID NOT NULL REFERENCES public.tramds_provinces(id) ON DELETE CASCADE,
  ward_id UUID REFERENCES public.tramds_wards(id) ON DELETE SET NULL,
  address_text VARCHAR(240) NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 8.18 AND 23.40),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 102.14 AND 109.50),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  phone_encrypted TEXT,
  phone_masked VARCHAR(24) NOT NULL DEFAULT 'Chưa xác minh',
  source_type VARCHAR(32) NOT NULL CHECK (
    source_type IN ('osm_overpass', 'admin_quick_import', 'demand_gap_task')
  ),
  external_ref VARCHAR(120),
  source_url TEXT,
  raw_excerpt TEXT NOT NULL DEFAULT '',
  feedback_positive_count INTEGER NOT NULL DEFAULT 0 CHECK (feedback_positive_count >= 0),
  feedback_negative_count INTEGER NOT NULL DEFAULT 0 CHECK (feedback_negative_count >= 0),
  ai_feedback_summary TEXT NOT NULL DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'watching', 'contacted', 'approved', 'rejected')
  ),
  admin_notes TEXT NOT NULL DEFAULT '',
  promoted_station_id UUID REFERENCES public.tramds_stations(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_tramds_source_external_ref UNIQUE (source_type, external_ref)
);

CREATE INDEX IF NOT EXISTS idx_tramds_sources_location
  ON public.tramds_source_candidates USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_tramds_sources_queue
  ON public.tramds_source_candidates (status, province_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_tramds_sources_geog ON public.tramds_source_candidates;
CREATE TRIGGER trg_tramds_sources_geog
  BEFORE INSERT OR UPDATE ON public.tramds_source_candidates
  FOR EACH ROW EXECUTE FUNCTION public.tramds_sync_location_geog();

DROP TRIGGER IF EXISTS trg_tramds_sources_updated_at ON public.tramds_source_candidates;
CREATE TRIGGER trg_tramds_sources_updated_at
  BEFORE UPDATE ON public.tramds_source_candidates
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 6: tramds_station_claims ("Tôi là chủ cơ sở này")
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_station_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.tramds_stations(id) ON DELETE CASCADE,
  claimant_name VARCHAR(120) NOT NULL,
  claimant_phone_encrypted TEXT NOT NULL,
  claimant_phone_masked VARCHAR(24) NOT NULL,
  proof_note TEXT NOT NULL,
  device_hash VARCHAR(128) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'verified', 'rejected')
  ),
  reviewed_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_claims_status
  ON public.tramds_station_claims (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_tramds_claims_updated_at ON public.tramds_station_claims;
CREATE TRIGGER trg_tramds_claims_updated_at
  BEFORE UPDATE ON public.tramds_station_claims
  FOR EACH ROW EXECUTE FUNCTION public.tramds_set_updated_at();

-- ============================================================================
-- TABLE 7: tramds_voice_requests (Intent log only — NO raw audio stored!)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_voice_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  input_mode VARCHAR(24) NOT NULL CHECK (input_mode IN ('voice_opus', 'text', 'quick_chip')),
  intent_category VARCHAR(36) NOT NULL,
  urgency VARCHAR(16) NOT NULL DEFAULT 'normal' CHECK (urgency IN ('normal', 'urgent', 'emergency')),
  extracted_slots JSONB NOT NULL DEFAULT '{}'::jsonb,
  needs_clarification BOOLEAN NOT NULL DEFAULT FALSE,
  matched_count INTEGER NOT NULL DEFAULT 0,
  tier1_matched_count INTEGER NOT NULL DEFAULT 0,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 8.18 AND 23.40),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 102.14 AND 109.50),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  device_hash VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_voice_requests_time
  ON public.tramds_voice_requests (created_at DESC);

DROP TRIGGER IF EXISTS trg_tramds_voice_requests_geog ON public.tramds_voice_requests;
CREATE TRIGGER trg_tramds_voice_requests_geog
  BEFORE INSERT OR UPDATE ON public.tramds_voice_requests
  FOR EACH ROW EXECUTE FUNCTION public.tramds_sync_location_geog();

-- ============================================================================
-- TABLE 8: tramds_unmet_demands (Bản đồ Nhu cầu Trống — Demand Gap Radar)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_unmet_demands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category VARCHAR(36) NOT NULL CHECK (
    category IN (
      'vehicle_rescue',
      'electrical_ac',
      'lock_drain',
      'night_pharmacy',
      'gas_water_essentials',
      'late_night_food_services'
    )
  ),
  raw_need VARCHAR(240) NOT NULL,
  province_id UUID REFERENCES public.tramds_provinces(id) ON DELETE SET NULL,
  ward_id UUID REFERENCES public.tramds_wards(id) ON DELETE SET NULL,
  lat DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN 8.18 AND 23.40),
  lng DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN 102.14 AND 109.50),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  urgency VARCHAR(16) NOT NULL DEFAULT 'normal',
  device_hash VARCHAR(128) NOT NULL,
  resolved_station_id UUID REFERENCES public.tramds_stations(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_unmet_demands_location
  ON public.tramds_unmet_demands USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_tramds_unmet_demands_gap
  ON public.tramds_unmet_demands (province_id, category, created_at DESC)
  WHERE resolved_station_id IS NULL;

DROP TRIGGER IF EXISTS trg_tramds_unmet_demands_geog ON public.tramds_unmet_demands;
CREATE TRIGGER trg_tramds_unmet_demands_geog
  BEFORE INSERT OR UPDATE ON public.tramds_unmet_demands
  FOR EACH ROW EXECUTE FUNCTION public.tramds_sync_location_geog();

-- ============================================================================
-- TABLE 9: tramds_call_sessions (Anti-Scrape Call Session + Verified Review)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_call_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.tramds_stations(id) ON DELETE CASCADE,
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

CREATE INDEX IF NOT EXISTS idx_tramds_call_sessions_station
  ON public.tramds_call_sessions (station_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tramds_call_sessions_device
  ON public.tramds_call_sessions (device_hash, created_at DESC);

-- ============================================================================
-- TABLE 10: tramds_station_reviews (Verified Call-to-Review -> Trust Score)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tramds_station_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.tramds_stations(id) ON DELETE CASCADE,
  call_session_id UUID NOT NULL UNIQUE REFERENCES public.tramds_call_sessions(id) ON DELETE RESTRICT,
  device_hash VARCHAR(128) NOT NULL,
  is_helpful BOOLEAN NOT NULL DEFAULT TRUE,
  answered BOOLEAN NOT NULL DEFAULT TRUE,
  rating SMALLINT NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  report_reason VARCHAR(24) NOT NULL DEFAULT 'none' CHECK (
    report_reason IN ('none', 'overcharging', 'unreachable', 'scam', 'rude')
  ),
  comment TEXT NOT NULL DEFAULT '',
  status VARCHAR(24) NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'flagged', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tramds_station_reviews_station
  ON public.tramds_station_reviews (station_id, status, created_at DESC);
