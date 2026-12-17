-- ============================================================================
-- TRẠM DÂN SINH V3.0 — MIGRATION 003: WAVE DISPATCH, ATOMIC LOCK & METRICS RPCs
-- 100% prefixed with `tramds_`.
-- ============================================================================

-- 1. Wave Matching RPC: PostGIS ST_DWithin + DispatchScore Formula + Contextual Memory
CREATE OR REPLACE FUNCTION public.tramds_find_wave_providers(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_category TEXT,
  p_radius_m INTEGER DEFAULT 2000,
  p_limit INTEGER DEFAULT 5,
  p_exclude_ids UUID[] DEFAULT '{}'::UUID[],
  p_preferred_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  display_name TEXT,
  provider_type public.tramds_provider_type,
  categories TEXT[],
  province_code TEXT,
  address_text TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  service_radius_m INTEGER,
  is_on_duty BOOLEAN,
  is_verified BOOLEAN,
  cccd_verified_at TIMESTAMPTZ,
  trust_score SMALLINT,
  acceptance_rate NUMERIC,
  median_eta_min SMALLINT,
  phone_masked TEXT,
  jobs_completed_nearby INTEGER,
  last_heartbeat_at TIMESTAMPTZ,
  distance_meters INTEGER,
  dispatch_score NUMERIC
)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH origin AS (
    SELECT ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::GEOGRAPHY AS pt
  )
  SELECT
    p.id,
    p.display_name,
    p.provider_type,
    p.categories,
    p.province_code,
    p.address_text,
    ST_Y(p.location::GEOMETRY) AS lat,
    ST_X(p.location::GEOMETRY) AS lng,
    p.service_radius_m,
    p.is_on_duty,
    p.is_verified,
    p.cccd_verified_at,
    p.trust_score,
    p.acceptance_rate,
    p.median_eta_min,
    p.phone_masked,
    p.jobs_completed_nearby,
    p.last_heartbeat_at,
    ROUND(ST_Distance(p.location, origin.pt))::INTEGER AS distance_meters,
    ROUND(
      (
        0.40 * GREATEST(0, LEAST(1, 1.0 - (ST_Distance(p.location, origin.pt) / GREATEST(p_radius_m, 500))))
        + 0.30 * (p.trust_score::NUMERIC / 100.0)
        + 0.20 * p.acceptance_rate::NUMERIC
        + 0.10 * GREATEST(0, LEAST(1, 1.0 - ((GREATEST(p.median_eta_min, 5) - 5.0) / 25.0)))
        + CASE WHEN p_preferred_id IS NOT NULL AND p.id = p_preferred_id THEN 0.50 ELSE 0.00 END
      )::NUMERIC,
      4
    ) AS dispatch_score
  FROM public.tramds_providers p
  CROSS JOIN origin
  WHERE p.is_on_duty = TRUE
    AND p.is_verified = TRUE
    AND p_category = ANY(p.categories)
    AND NOT (p.id = ANY(COALESCE(p_exclude_ids, '{}'::UUID[])))
    AND (
      ST_DWithin(p.location, origin.pt, LEAST(p_radius_m, p.service_radius_m))
      OR (p_preferred_id IS NOT NULL AND p.id = p_preferred_id AND ST_DWithin(p.location, origin.pt, 8000))
    )
  ORDER BY dispatch_score DESC, distance_meters ASC
  LIMIT GREATEST(1, LEAST(p_limit, 20));
$$;

-- 2. Atomic Bid Acceptance Lock RPC (FOR UPDATE prevents race conditions 100%)
CREATE OR REPLACE FUNCTION public.tramds_accept_bid(
  p_dispatch_id UUID,
  p_bid_id UUID,
  p_device_hash TEXT
)
RETURNS TABLE (
  ok BOOLEAN,
  error_code TEXT,
  matched_provider_id UUID,
  quoted_price_vnd INTEGER,
  eta_minutes SMALLINT,
  is_within_shield BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dispatch public.tramds_dispatches%ROWTYPE;
  v_bid public.tramds_dispatch_bids%ROWTYPE;
BEGIN
  -- Row-level pessimistic lock on the dispatch session
  SELECT * INTO v_dispatch
  FROM public.tramds_dispatches
  WHERE id = p_dispatch_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'DISPATCH_NOT_FOUND', NULL::UUID, NULL::INTEGER, NULL::SMALLINT, NULL::BOOLEAN;
    RETURN;
  END IF;

  IF v_dispatch.device_hash <> p_device_hash THEN
    RETURN QUERY SELECT FALSE, 'FORBIDDEN_DEVICE', NULL::UUID, NULL::INTEGER, NULL::SMALLINT, NULL::BOOLEAN;
    RETURN;
  END IF;

  IF v_dispatch.status NOT IN ('broadcasting_wave_1', 'broadcasting_wave_2') THEN
    RETURN QUERY SELECT FALSE, 'ALREADY_LOCKED', v_dispatch.matched_provider_id, NULL::INTEGER, NULL::SMALLINT, NULL::BOOLEAN;
    RETURN;
  END IF;

  SELECT * INTO v_bid
  FROM public.tramds_dispatch_bids
  WHERE id = p_bid_id
    AND dispatch_id = p_dispatch_id
    AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'BID_NOT_AVAILABLE', NULL::UUID, NULL::INTEGER, NULL::SMALLINT, NULL::BOOLEAN;
    RETURN;
  END IF;

  -- Accept winning bid & reject all competing bids atomically
  UPDATE public.tramds_dispatch_bids
  SET status = 'accepted'
  WHERE id = p_bid_id;

  UPDATE public.tramds_dispatch_bids
  SET status = 'rejected'
  WHERE dispatch_id = p_dispatch_id
    AND id <> p_bid_id
    AND status = 'pending';

  UPDATE public.tramds_dispatches
  SET status = 'matched',
      matched_provider_id = v_bid.provider_id,
      matched_bid_id = v_bid.id
  WHERE id = p_dispatch_id;

  RETURN QUERY SELECT TRUE, NULL::TEXT, v_bid.provider_id, v_bid.quoted_price_vnd, v_bid.eta_minutes, v_bid.is_within_shield;
END;
$$;

-- 3. Recalculate Provider Trust Score, Acceptance Rate & Median ETA
CREATE OR REPLACE FUNCTION public.tramds_recalculate_provider_metrics(p_provider_id UUID)
RETURNS TABLE (
  new_trust_score SMALLINT,
  new_acceptance_rate NUMERIC,
  new_median_eta SMALLINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_verified BOOLEAN;
  v_cccd BOOLEAN;
  v_rating_count INTEGER;
  v_rating_sum NUMERIC;
  v_dishonest_count INTEGER;
  v_total_bids INTEGER;
  v_accepted_bids INTEGER;
  v_median_eta NUMERIC;
  v_base NUMERIC;
  v_rating_pts NUMERIC;
  v_acc_rate NUMERIC;
  v_trust SMALLINT;
BEGIN
  SELECT is_verified, (cccd_verified_at IS NOT NULL)
  INTO v_verified, v_cccd
  FROM public.tramds_providers
  WHERE id = p_provider_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT COUNT(*), COALESCE(SUM(rating), 0), COUNT(*) FILTER (WHERE is_price_honest = FALSE)
  INTO v_rating_count, v_rating_sum, v_dishonest_count
  FROM public.tramds_reviews
  WHERE provider_id = p_provider_id;

  SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'accepted'),
         COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY eta_minutes), 12)
  INTO v_total_bids, v_accepted_bids, v_median_eta
  FROM public.tramds_dispatch_bids
  WHERE provider_id = p_provider_id;

  v_base := (CASE WHEN v_verified THEN 30 ELSE 12 END) + (CASE WHEN v_cccd THEN 10 ELSE 0 END);
  v_rating_pts := (((v_rating_sum + 3 * 4.3) / (v_rating_count + 3)) - 1.0) / 4.0 * 40.0;
  v_acc_rate := CASE
    WHEN v_total_bids > 0 THEN GREATEST(0.15, LEAST(1.0, ROUND(v_accepted_bids::NUMERIC / v_total_bids::NUMERIC, 3)))
    ELSE 0.850
  END;

  v_trust := GREATEST(0, LEAST(100, ROUND(v_base + v_rating_pts + (v_acc_rate * 20.0) - LEAST(54, v_dishonest_count * 18))))::SMALLINT;

  UPDATE public.tramds_providers
  SET trust_score = v_trust,
      acceptance_rate = v_acc_rate,
      median_eta_min = GREATEST(3, LEAST(60, ROUND(v_median_eta)))::SMALLINT,
      jobs_completed_nearby = v_rating_count
  WHERE id = p_provider_id;

  RETURN QUERY SELECT v_trust, v_acc_rate, GREATEST(3, LEAST(60, ROUND(v_median_eta)))::SMALLINT;
END;
$$;

-- 4. Cron Maintenance RPC: Close expired waves & purge logs older than 14 days (Free-Tier DB guard)
CREATE OR REPLACE FUNCTION public.tramds_cleanup_expired()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expired_count INTEGER := 0;
  v_purged_dispatches INTEGER := 0;
  v_purged_bot_logs INTEGER := 0;
BEGIN
  UPDATE public.tramds_dispatches
  SET status = 'expired'
  WHERE status IN ('draft', 'broadcasting_wave_1', 'broadcasting_wave_2')
    AND expires_at < NOW() - INTERVAL '5 minutes';
  GET DIAGNOSTICS v_expired_count = ROW_COUNT;

  UPDATE public.tramds_dispatch_bids b
  SET status = 'expired'
  FROM public.tramds_dispatches d
  WHERE b.dispatch_id = d.id
    AND b.status = 'pending'
    AND d.status IN ('expired', 'cancelled', 'fallback');

  DELETE FROM public.tramds_dispatches
  WHERE status IN ('expired', 'cancelled')
    AND created_at < NOW() - INTERVAL '14 days';
  GET DIAGNOSTICS v_purged_dispatches = ROW_COUNT;

  DELETE FROM public.tramds_security_disputes
  WHERE type = 'bot_block'
    AND created_at < NOW() - INTERVAL '14 days';
  GET DIAGNOSTICS v_purged_bot_logs = ROW_COUNT;

  RETURN jsonb_build_object(
    'expiredDispatchesClosed', v_expired_count,
    'purgedOldDispatches', v_purged_dispatches,
    'purgedOldBotLogs', v_purged_bot_logs,
    'ranAt', NOW()
  );
END;
$$;
