-- ============================================================================
-- TRẠM DÂN SINH V3.0 — MIGRATION 001: CORE POSTGIS SCHEMA (9 tramds_* TABLES)
-- 100% of tables, enums, indexes, and constraints carry the `tramds_` prefix.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Enums (all prefixed with tramds_)
DO $$ BEGIN
  CREATE TYPE public.tramds_user_role AS ENUM ('citizen', 'provider', 'local_admin', 'root_admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tramds_provider_type AS ENUM ('fixed_anchor', 'micro_pro');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tramds_urgency AS ENUM ('normal', 'urgent', 'emergency');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tramds_dispatch_status AS ENUM (
    'draft',
    'broadcasting_wave_1',
    'broadcasting_wave_2',
    'matched',
    'in_progress',
    'completed',
    'fallback',
    'expired',
    'cancelled'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tramds_bid_status AS ENUM ('pending', 'accepted', 'rejected', 'expired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tramds_dispute_type AS ENUM ('bot_block', 'price_dispute', 'spam_report');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.tramds_dispute_status AS ENUM ('open', 'investigating', 'resolved');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 1. tramds_profiles — RBAC profiles (citizen | provider | local_admin | root_admin)
CREATE TABLE IF NOT EXISTS public.tramds_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  role public.tramds_user_role NOT NULL DEFAULT 'citizen',
  full_name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone_hash TEXT,
  assigned_province_codes TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. tramds_locations — 34 provinces & key wards with PostGIS center coordinates
CREATE TABLE IF NOT EXISTS public.tramds_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  province_code TEXT NOT NULL,
  province_slug TEXT NOT NULL,
  province_name TEXT NOT NULL,
  ward_slug TEXT,
  ward_name TEXT,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  is_phase1_launch BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (province_code, ward_slug)
);

CREATE INDEX IF NOT EXISTS tramds_locations_geo_idx
  ON public.tramds_locations USING GIST (location);
CREATE INDEX IF NOT EXISTS tramds_locations_province_idx
  ON public.tramds_locations (province_code, province_slug);

-- 3. tramds_providers — Fixed Anchor Stations & Micro-Pro Neighborhood Pros
CREATE TABLE IF NOT EXISTS public.tramds_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES public.tramds_profiles(id) ON DELETE SET NULL,
  display_name TEXT NOT NULL,
  provider_type public.tramds_provider_type NOT NULL DEFAULT 'fixed_anchor',
  categories TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  province_code TEXT NOT NULL DEFAULT 'CT',
  address_text TEXT NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  service_radius_m INTEGER NOT NULL DEFAULT 3000 CHECK (service_radius_m BETWEEN 500 AND 15000),
  is_on_duty BOOLEAN NOT NULL DEFAULT FALSE,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  cccd_verified_at TIMESTAMPTZ,
  trust_score SMALLINT NOT NULL DEFAULT 75 CHECK (trust_score BETWEEN 0 AND 100),
  acceptance_rate NUMERIC(4, 3) NOT NULL DEFAULT 0.880 CHECK (acceptance_rate BETWEEN 0 AND 1),
  median_eta_min SMALLINT NOT NULL DEFAULT 12 CHECK (median_eta_min BETWEEN 2 AND 120),
  jobs_completed_nearby INTEGER NOT NULL DEFAULT 0,
  phone_masked TEXT NOT NULL,
  phone_encrypted TEXT NOT NULL,
  telegram_chat_id TEXT,
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tramds_providers_geo_idx
  ON public.tramds_providers USING GIST (location);
CREATE INDEX IF NOT EXISTS tramds_providers_duty_cat_idx
  ON public.tramds_providers (is_on_duty, province_code) WHERE is_on_duty = TRUE;
CREATE INDEX IF NOT EXISTS tramds_providers_categories_gin_idx
  ON public.tramds_providers USING GIN (categories);

-- 4. tramds_price_shields — Transparent local price ceilings/floors per province & category
CREATE TABLE IF NOT EXISTS public.tramds_price_shields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  province_code TEXT NOT NULL DEFAULT 'CT',
  category TEXT NOT NULL,
  service_label TEXT NOT NULL,
  min_price_vnd INTEGER NOT NULL CHECK (min_price_vnd >= 10000),
  max_price_vnd INTEGER NOT NULL CHECK (max_price_vnd >= min_price_vnd),
  unit_label TEXT NOT NULL DEFAULT 'VNĐ / lượt',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (province_code, category)
);

CREATE INDEX IF NOT EXISTS tramds_price_shields_lookup_idx
  ON public.tramds_price_shields (province_code, category);

-- 5. tramds_dispatches — Reverse Voice-Dispatch broadcast sessions (0-30s wave lifecycle)
CREATE TABLE IF NOT EXISTS public.tramds_dispatches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  citizen_id UUID REFERENCES public.tramds_profiles(id) ON DELETE SET NULL,
  device_hash TEXT NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  province_code TEXT NOT NULL DEFAULT 'CT',
  category TEXT NOT NULL,
  urgency public.tramds_urgency NOT NULL DEFAULT 'urgent',
  clean_summary TEXT NOT NULL,
  price_shield_min INTEGER NOT NULL,
  price_shield_max INTEGER NOT NULL,
  current_wave SMALLINT NOT NULL DEFAULT 1 CHECK (current_wave IN (1, 2, 3)),
  status public.tramds_dispatch_status NOT NULL DEFAULT 'broadcasting_wave_1',
  preferred_provider_id UUID REFERENCES public.tramds_providers(id) ON DELETE SET NULL,
  matched_provider_id UUID REFERENCES public.tramds_providers(id) ON DELETE SET NULL,
  matched_bid_id UUID,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 seconds'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tramds_dispatches_geo_idx
  ON public.tramds_dispatches USING GIST (location);
CREATE INDEX IF NOT EXISTS tramds_dispatches_status_created_idx
  ON public.tramds_dispatches (status, created_at DESC);
CREATE INDEX IF NOT EXISTS tramds_dispatches_device_idx
  ON public.tramds_dispatches (device_hash, created_at DESC);

-- 6. tramds_dispatch_bids — 1-tap provider quotes (UNIQUE per dispatch & provider)
CREATE TABLE IF NOT EXISTS public.tramds_dispatch_bids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispatch_id UUID NOT NULL REFERENCES public.tramds_dispatches(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.tramds_providers(id) ON DELETE CASCADE,
  quoted_price_vnd INTEGER NOT NULL CHECK (quoted_price_vnd >= 10000),
  eta_minutes SMALLINT NOT NULL CHECK (eta_minutes BETWEEN 2 AND 120),
  note TEXT NOT NULL DEFAULT '',
  is_within_shield BOOLEAN NOT NULL DEFAULT TRUE,
  status public.tramds_bid_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (dispatch_id, provider_id)
);

CREATE INDEX IF NOT EXISTS tramds_dispatch_bids_dispatch_idx
  ON public.tramds_dispatch_bids (dispatch_id, status, created_at ASC);
CREATE INDEX IF NOT EXISTS tramds_dispatch_bids_provider_idx
  ON public.tramds_dispatch_bids (provider_id, created_at DESC);

-- 7. tramds_reviews — Verified 1-per-dispatch reviews driving trust & price honesty
CREATE TABLE IF NOT EXISTS public.tramds_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispatch_id UUID NOT NULL UNIQUE REFERENCES public.tramds_dispatches(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES public.tramds_providers(id) ON DELETE CASCADE,
  citizen_device_hash TEXT NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  is_price_honest BOOLEAN NOT NULL DEFAULT TRUE,
  quick_tags TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tramds_reviews_provider_idx
  ON public.tramds_reviews (provider_id, created_at DESC);

-- 8. tramds_demand_gaps — Auto-captured unmet needs when 30s wave reaches fallback
CREATE TABLE IF NOT EXISTS public.tramds_demand_gaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispatch_id UUID REFERENCES public.tramds_dispatches(id) ON DELETE SET NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  province_code TEXT NOT NULL DEFAULT 'CT',
  category TEXT NOT NULL,
  raw_need TEXT NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tramds_demand_gaps_geo_idx
  ON public.tramds_demand_gaps USING GIST (location);
CREATE INDEX IF NOT EXISTS tramds_demand_gaps_open_idx
  ON public.tramds_demand_gaps (resolved, province_code, created_at DESC);

-- 9. tramds_security_disputes — Bot blocks, price dishonesty disputes & spam reports
CREATE TABLE IF NOT EXISTS public.tramds_security_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.tramds_dispute_type NOT NULL,
  dispatch_id UUID REFERENCES public.tramds_dispatches(id) ON DELETE SET NULL,
  provider_id UUID REFERENCES public.tramds_providers(id) ON DELETE SET NULL,
  device_hash TEXT,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  status public.tramds_dispute_status NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tramds_security_disputes_status_idx
  ON public.tramds_security_disputes (status, type, created_at DESC);

-- Enable Supabase Realtime on live dispatch & bid tables (saves Render RAM!)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.tramds_dispatches;
    EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.tramds_dispatch_bids;
    EXCEPTION WHEN duplicate_object THEN NULL; END;
  END IF;
END $$;
