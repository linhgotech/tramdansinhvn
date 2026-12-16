-- ============================================================================
-- TRẠM DÂN SINH v2.0 - MIGRATION 003: SMART MATCHING, TRUST SCORE & DEMAND GAP RPCS
-- ============================================================================

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- RPC #1: match_nearby_stations (2-Tier Weighted Hyper-Local Matching)
-- Priority: Tier 1 + On-Duty / Late-Night -> Trust Score -> Real Geodesic Distance
-- NEVER exposes phone_encrypted!
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.match_nearby_stations(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_category TEXT DEFAULT NULL,
  p_urgency TEXT DEFAULT 'normal',
  p_max_radius_m INTEGER DEFAULT 5000,
  p_limit INTEGER DEFAULT 15
)
RETURNS TABLE (
  id UUID,
  slug VARCHAR(160),
  display_name VARCHAR(160),
  category VARCHAR(36),
  tier VARCHAR(24),
  status VARCHAR(24),
  trust_score SMALLINT,
  monitoring_tier VARCHAR(16),
  anchor_mode VARCHAR(24),
  is_on_duty BOOLEAN,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  address_text VARCHAR(240),
  service_radius_m INTEGER,
  operating_hours JSONB,
  is_late_night BOOLEAN,
  price_min INTEGER,
  price_max INTEGER,
  price_note VARCHAR(240),
  phone_masked VARCHAR(24),
  source_origin VARCHAR(64),
  reviews_count INTEGER,
  helpful_rate NUMERIC(5,2),
  distance_meters INTEGER,
  match_rank_score NUMERIC(8,2),
  last_verified_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH origin AS (
    SELECT
      ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography AS geog,
      EXTRACT(HOUR FROM (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')) AS vn_hour
  ),
  candidates AS (
    SELECT
      s.id,
      s.slug,
      s.display_name,
      s.category,
      s.tier,
      s.status,
      s.trust_score,
      s.monitoring_tier,
      s.anchor_mode,
      s.is_on_duty,
      s.lat,
      s.lng,
      s.address_text,
      s.service_radius_m,
      s.operating_hours,
      s.is_late_night,
      s.price_min,
      s.price_max,
      s.price_note,
      s.phone_masked,
      s.source_origin,
      s.reviews_count,
      s.helpful_rate,
      ROUND(ST_Distance(s.location, o.geog))::INTEGER AS distance_meters,
      s.last_verified_at,
      o.vn_hour
    FROM public.tramds_stations s
    CROSS JOIN origin o
    WHERE s.status = 'active'
      AND (p_category IS NULL OR s.category = p_category)
      AND ST_DWithin(s.location, o.geog, LEAST(GREATEST(p_max_radius_m, 500), 20000))
  )
  SELECT
    c.id,
    c.slug,
    c.display_name,
    c.category,
    c.tier,
    c.status,
    c.trust_score,
    c.monitoring_tier,
    c.anchor_mode,
    c.is_on_duty,
    c.lat,
    c.lng,
    c.address_text,
    c.service_radius_m,
    c.operating_hours,
    c.is_late_night,
    c.price_min,
    c.price_max,
    c.price_note,
    c.phone_masked,
    c.source_origin,
    c.reviews_count,
    c.helpful_rate,
    c.distance_meters,
    ROUND((
      (CASE WHEN c.tier = 'verified_anchor' THEN 500.0 ELSE 0.0 END)
      + (CASE WHEN c.is_on_duty THEN 220.0 ELSE 0.0 END)
      + (CASE WHEN c.is_late_night AND (c.vn_hour >= 21 OR c.vn_hour < 6 OR p_urgency = 'emergency') THEN 90.0 ELSE 0.0 END)
      + (c.trust_score::double precision * 2.5)
      + GREATEST(0.0, 150.0 - (c.distance_meters::double precision / 40.0))
      + (CASE WHEN c.distance_meters <= c.service_radius_m THEN 60.0 ELSE 0.0 END)
    )::numeric, 2) AS match_rank_score,
    c.last_verified_at
  FROM candidates c
  ORDER BY match_rank_score DESC, c.distance_meters ASC
  LIMIT LEAST(GREATEST(p_limit, 1), 30);
$$;

GRANT EXECUTE ON FUNCTION public.match_nearby_stations(DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT, INTEGER, INTEGER)
  TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- RPC #2: recalculate_station_trust_score (0..100 Bayesian Trust Engine)
-- Formula: Admin(+40) + Reviews(+30) + Pickup(+20) + Maturity(+10) - BadPenalty(up to -50)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recalculate_station_trust_score(
  p_station_id UUID
)
RETURNS TABLE (
  station_id UUID,
  new_trust_score SMALLINT,
  new_monitoring_tier VARCHAR(16),
  new_status VARCHAR(24),
  reviews_count INTEGER,
  helpful_rate NUMERIC(5,2)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_station public.tramds_stations%ROWTYPE;
  v_total INTEGER := 0;
  v_helpful INTEGER := 0;
  v_answered INTEGER := 0;
  v_severe INTEGER := 0;
  v_minor INTEGER := 0;
  v_recent_bad INTEGER := 0;
  v_age_days INTEGER := 0;
  v_admin_pts DOUBLE PRECISION;
  v_review_pts DOUBLE PRECISION;
  v_pickup_pts DOUBLE PRECISION;
  v_maturity_pts DOUBLE PRECISION;
  v_penalty DOUBLE PRECISION;
  v_score SMALLINT;
  v_mon_tier VARCHAR(16);
  v_next_status VARCHAR(24);
  v_helpful_pct NUMERIC(5,2);
BEGIN
  SELECT * INTO v_station FROM public.tramds_stations WHERE id = p_station_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'STATION_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE is_helpful = TRUE)::INTEGER,
    COUNT(*) FILTER (WHERE answered = TRUE)::INTEGER,
    COUNT(*) FILTER (WHERE report_reason IN ('overcharging', 'scam'))::INTEGER,
    COUNT(*) FILTER (WHERE report_reason IN ('unreachable', 'rude'))::INTEGER,
    COUNT(*) FILTER (
      WHERE report_reason <> 'none' AND created_at >= NOW() - INTERVAL '14 days'
    )::INTEGER
  INTO v_total, v_helpful, v_answered, v_severe, v_minor, v_recent_bad
  FROM public.tramds_station_reviews
  WHERE tramds_station_reviews.station_id = p_station_id
    AND status = 'published';

  v_age_days := GREATEST(0, EXTRACT(DAY FROM (NOW() - v_station.created_at))::INTEGER);
  v_admin_pts := CASE WHEN v_station.tier = 'verified_anchor' THEN 40.0 ELSE 10.0 END;
  v_review_pts := 30.0 * ((v_helpful + 1.5) / (v_total + 3.0));
  v_pickup_pts := 20.0 * ((v_answered + 2.0) / (v_total + 3.0));
  v_maturity_pts := LEAST(10.0, 2.0 + FLOOR(v_age_days / 15.0));
  v_penalty := LEAST(50.0, (v_severe * 25.0) + (v_minor * 12.0));

  v_score := LEAST(100, GREATEST(0, ROUND(v_admin_pts + v_review_pts + v_pickup_pts + v_maturity_pts - v_penalty)))::SMALLINT;

  IF v_score < 60 OR v_recent_bad > 0 OR v_age_days < 14 THEN
    v_mon_tier := 'hot';
  ELSIF v_score >= 85 AND v_station.tier = 'verified_anchor' AND v_age_days >= 30 THEN
    v_mon_tier := 'cold';
  ELSE
    v_mon_tier := 'stable';
  END IF;

  v_next_status := CASE
    WHEN v_station.status = 'suspended' THEN 'suspended'
    WHEN v_score < 35 THEN 'monitoring'
    ELSE 'active'
  END;

  v_helpful_pct := CASE
    WHEN v_total = 0 THEN 100.00
    ELSE ROUND((v_helpful::numeric / v_total::numeric) * 100.0, 2)
  END;

  UPDATE public.tramds_stations
  SET
    trust_score = v_score,
    monitoring_tier = v_mon_tier,
    status = v_next_status,
    reviews_count = v_total,
    helpful_rate = v_helpful_pct
  WHERE id = p_station_id;

  station_id := p_station_id;
  new_trust_score := v_score;
  new_monitoring_tier := v_mon_tier;
  new_status := v_next_status;
  reviews_count := v_total;
  helpful_rate := v_helpful_pct;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.recalculate_station_trust_score(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_station_trust_score(UUID) TO service_role;

-- ----------------------------------------------------------------------------
-- RPC #3: get_demand_gap_hotspots (Demand Gap Radar Aggregation)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_demand_gap_hotspots(
  p_province_id UUID DEFAULT NULL,
  p_days INTEGER DEFAULT 30
)
RETURNS TABLE (
  province_slug VARCHAR(80),
  ward_name VARCHAR(160),
  category VARCHAR(36),
  demand_count INTEGER,
  latest_need VARCHAR(240),
  center_lat DOUBLE PRECISION,
  center_lng DOUBLE PRECISION,
  last_seen_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE(p.slug, 'can-tho')::VARCHAR(80) AS province_slug,
    COALESCE(w.name, 'Khu vực trung tâm')::VARCHAR(160) AS ward_name,
    u.category,
    COUNT(*)::INTEGER AS demand_count,
    (ARRAY_AGG(u.raw_need ORDER BY u.created_at DESC))[1]::VARCHAR(240) AS latest_need,
    AVG(u.lat)::DOUBLE PRECISION AS center_lat,
    AVG(u.lng)::DOUBLE PRECISION AS center_lng,
    MAX(u.created_at) AS last_seen_at
  FROM public.tramds_unmet_demands u
  LEFT JOIN public.tramds_provinces p ON p.id = u.province_id
  LEFT JOIN public.tramds_wards w ON w.id = u.ward_id
  WHERE u.resolved_station_id IS NULL
    AND u.created_at >= NOW() - MAKE_INTERVAL(days => GREATEST(p_days, 1))
    AND (p_province_id IS NULL OR u.province_id = p_province_id)
  GROUP BY p.slug, w.name, u.category
  ORDER BY demand_count DESC, last_seen_at DESC
  LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.get_demand_gap_hotspots(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_demand_gap_hotspots(UUID, INTEGER) TO service_role;

-- ----------------------------------------------------------------------------
-- RPC #4: tramds_reputation_sweep (Daily 02:30 UTC+7 Cron Sweep & DB Retention)
-- Protects Supabase 500MB Free Tier + flags stale/hot stations for Admin review
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tramds_reputation_sweep()
RETURNS TABLE (
  hot_stations_flagged INTEGER,
  stale_stations_escalated INTEGER,
  pruned_voice_logs INTEGER,
  pruned_call_sessions INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hot INTEGER := 0;
  v_stale INTEGER := 0;
  v_voice INTEGER := 0;
  v_calls INTEGER := 0;
BEGIN
  -- 1. Escalate stable/cold stations whose last verification is overdue (> 45 days) to hot
  UPDATE public.tramds_stations
  SET monitoring_tier = 'hot'
  WHERE status = 'active'
    AND monitoring_tier <> 'hot'
    AND COALESCE(last_verified_at, created_at) < NOW() - INTERVAL '45 days';
  GET DIAGNOSTICS v_stale = ROW_COUNT;

  SELECT COUNT(*)::INTEGER INTO v_hot
  FROM public.tramds_stations
  WHERE monitoring_tier = 'hot' AND status IN ('active', 'monitoring');

  -- 2. Decree 13/2023/NĐ-CP & 500MB DB Retention: prune logs older than 90 days
  DELETE FROM public.tramds_voice_requests
  WHERE created_at < NOW() - INTERVAL '90 days';
  GET DIAGNOSTICS v_voice = ROW_COUNT;

  DELETE FROM public.tramds_call_sessions
  WHERE review_submitted = FALSE
    AND created_at < NOW() - INTERVAL '90 days';
  GET DIAGNOSTICS v_calls = ROW_COUNT;

  hot_stations_flagged := v_hot;
  stale_stations_escalated := v_stale;
  pruned_voice_logs := v_voice;
  pruned_call_sessions := v_calls;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.tramds_reputation_sweep() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tramds_reputation_sweep() TO service_role;
