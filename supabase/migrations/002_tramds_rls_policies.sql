-- ============================================================================
-- TRẠM DÂN SINH V3.0 — MIGRATION 002: ZERO-TRUST RLS POLICIES (9/9 tramds_*)
-- ============================================================================

-- Helper function (prefixed with tramds_) checking current JWT admin role
CREATE OR REPLACE FUNCTION public.tramds_current_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role::TEXT FROM public.tramds_profiles WHERE auth_user_id = auth.uid() AND is_active = TRUE LIMIT 1),
    'citizen'
  );
$$;

CREATE OR REPLACE FUNCTION public.tramds_is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.tramds_current_role() IN ('local_admin', 'root_admin');
$$;

-- Enable Row-Level Security on 100% (9/9) tramds_* tables
ALTER TABLE public.tramds_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_price_shields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_dispatch_bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_demand_gaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tramds_security_disputes ENABLE ROW LEVEL SECURITY;

-- Column-level isolation: NEVER expose phone_encrypted or telegram_chat_id to anon/authenticated
REVOKE SELECT (phone_encrypted, telegram_chat_id) ON public.tramds_providers FROM anon, authenticated;

-- 1. tramds_profiles
DROP POLICY IF EXISTS tramds_profiles_self_or_root_select ON public.tramds_profiles;
CREATE POLICY tramds_profiles_self_or_root_select ON public.tramds_profiles
  FOR SELECT USING (auth_user_id = auth.uid() OR public.tramds_current_role() = 'root_admin');

DROP POLICY IF EXISTS tramds_profiles_root_manage ON public.tramds_profiles;
CREATE POLICY tramds_profiles_root_manage ON public.tramds_profiles
  FOR ALL USING (public.tramds_current_role() = 'root_admin')
  WITH CHECK (public.tramds_current_role() = 'root_admin');

-- 2. tramds_locations (public read, admin write)
DROP POLICY IF EXISTS tramds_locations_public_read ON public.tramds_locations;
CREATE POLICY tramds_locations_public_read ON public.tramds_locations
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS tramds_locations_admin_write ON public.tramds_locations;
CREATE POLICY tramds_locations_admin_write ON public.tramds_locations
  FOR ALL USING (public.tramds_is_admin())
  WITH CHECK (public.tramds_is_admin());

-- 3. tramds_providers (public read of non-sensitive columns only; admin/owner manage)
DROP POLICY IF EXISTS tramds_providers_public_read ON public.tramds_providers;
CREATE POLICY tramds_providers_public_read ON public.tramds_providers
  FOR SELECT USING (is_verified = TRUE OR public.tramds_is_admin());

DROP POLICY IF EXISTS tramds_providers_admin_write ON public.tramds_providers;
CREATE POLICY tramds_providers_admin_write ON public.tramds_providers
  FOR ALL USING (public.tramds_is_admin())
  WITH CHECK (public.tramds_is_admin());

-- 4. tramds_price_shields (public read, admin write)
DROP POLICY IF EXISTS tramds_price_shields_public_read ON public.tramds_price_shields;
CREATE POLICY tramds_price_shields_public_read ON public.tramds_price_shields
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS tramds_price_shields_admin_write ON public.tramds_price_shields;
CREATE POLICY tramds_price_shields_admin_write ON public.tramds_price_shields
  FOR ALL USING (public.tramds_is_admin())
  WITH CHECK (public.tramds_is_admin());

-- 5. tramds_dispatches (active broadcast visible to realtime subscribers; writes via service_role API)
DROP POLICY IF EXISTS tramds_dispatches_scoped_read ON public.tramds_dispatches;
CREATE POLICY tramds_dispatches_scoped_read ON public.tramds_dispatches
  FOR SELECT USING (
    public.tramds_is_admin()
    OR status IN ('broadcasting_wave_1', 'broadcasting_wave_2')
  );

-- 6. tramds_dispatch_bids (scoped read for active bids so Supabase Realtime delivers bids cleanly)
DROP POLICY IF EXISTS tramds_dispatch_bids_scoped_read ON public.tramds_dispatch_bids;
CREATE POLICY tramds_dispatch_bids_scoped_read ON public.tramds_dispatch_bids
  FOR SELECT USING (
    public.tramds_is_admin()
    OR status IN ('pending', 'accepted')
  );

-- 7. tramds_reviews (public read of verified ratings; writes via Fastify API only)
DROP POLICY IF EXISTS tramds_reviews_public_read ON public.tramds_reviews;
CREATE POLICY tramds_reviews_public_read ON public.tramds_reviews
  FOR SELECT USING (TRUE);

-- 8. tramds_demand_gaps (STRICTLY ADMIN ONLY — zero public read)
DROP POLICY IF EXISTS tramds_demand_gaps_admin_only ON public.tramds_demand_gaps;
CREATE POLICY tramds_demand_gaps_admin_only ON public.tramds_demand_gaps
  FOR ALL USING (public.tramds_is_admin())
  WITH CHECK (public.tramds_is_admin());

-- 9. tramds_security_disputes (STRICTLY ADMIN ONLY — zero public read)
DROP POLICY IF EXISTS tramds_security_disputes_admin_only ON public.tramds_security_disputes;
CREATE POLICY tramds_security_disputes_admin_only ON public.tramds_security_disputes
  FOR ALL USING (public.tramds_is_admin())
  WITH CHECK (public.tramds_is_admin());
