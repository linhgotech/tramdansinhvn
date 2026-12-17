-- ============================================================================
-- TRẠM DÂN SINH V3.0 — MIGRATION 000: SAFE LEGACY CLEANUP
-- Drops ONLY obsolete V1/V2 Trạm Dân Sinh tables & RPC functions (both old
-- unprefixed draft tables and obsolete V1/V2 tramds_* tables) without touching
-- any unrelated projects sharing the same Supabase database.
-- ============================================================================

-- 1. Drop legacy V1/V2 RPC functions
DROP FUNCTION IF EXISTS public.get_nearby_incidents CASCADE;
DROP FUNCTION IF EXISTS public.get_nearby_providers CASCADE;
DROP FUNCTION IF EXISTS public.confirm_incident_with_decay CASCADE;
DROP FUNCTION IF EXISTS public.match_nearby_stations CASCADE;
DROP FUNCTION IF EXISTS public.recalculate_station_trust_score CASCADE;
DROP FUNCTION IF EXISTS public.get_demand_gap_hotspots CASCADE;
DROP FUNCTION IF EXISTS public.tramds_match_nearby_stations CASCADE;
DROP FUNCTION IF EXISTS public.tramds_recalculate_station_trust_score CASCADE;
DROP FUNCTION IF EXISTS public.tramds_get_demand_gap_hotspots CASCADE;
DROP FUNCTION IF EXISTS public.tramds_reputation_sweep CASCADE;

-- 2. Drop legacy unprefixed V1/V2 Trạm Dân Sinh draft tables (if any ever existed)
DROP TABLE IF EXISTS public.incident_votes CASCADE;
DROP TABLE IF EXISTS public.incidents CASCADE;
DROP TABLE IF EXISTS public.iot_water_readings CASCADE;
DROP TABLE IF EXISTS public.iot_stations CASCADE;
DROP TABLE IF EXISTS public.provider_reviews CASCADE;
DROP TABLE IF EXISTS public.call_sessions CASCADE;
DROP TABLE IF EXISTS public.service_providers CASCADE;
DROP TABLE IF EXISTS public.utility_schedules CASCADE;
DROP TABLE IF EXISTS public.station_reviews CASCADE;
DROP TABLE IF EXISTS public.station_claims CASCADE;
DROP TABLE IF EXISTS public.source_candidates CASCADE;
DROP TABLE IF EXISTS public.voice_requests CASCADE;
DROP TABLE IF EXISTS public.unmet_demands CASCADE;
DROP TABLE IF EXISTS public.stations CASCADE;
DROP TABLE IF EXISTS public.admin_profiles CASCADE;
DROP TABLE IF EXISTS public.wards CASCADE;
DROP TABLE IF EXISTS public.provinces CASCADE;

-- 3. Drop obsolete V1/V2 tramds_* tables replaced by V3.0 Reverse Voice-Dispatch
DROP TABLE IF EXISTS public.tramds_incident_votes CASCADE;
DROP TABLE IF EXISTS public.tramds_incidents CASCADE;
DROP TABLE IF EXISTS public.tramds_iot_water_readings CASCADE;
DROP TABLE IF EXISTS public.tramds_iot_stations CASCADE;
DROP TABLE IF EXISTS public.tramds_provider_reviews CASCADE;
DROP TABLE IF EXISTS public.tramds_service_providers CASCADE;
DROP TABLE IF EXISTS public.tramds_utility_schedules CASCADE;
DROP TABLE IF EXISTS public.tramds_station_reviews CASCADE;
DROP TABLE IF EXISTS public.tramds_call_sessions CASCADE;
DROP TABLE IF EXISTS public.tramds_station_claims CASCADE;
DROP TABLE IF EXISTS public.tramds_source_candidates CASCADE;
DROP TABLE IF EXISTS public.tramds_voice_requests CASCADE;
DROP TABLE IF EXISTS public.tramds_unmet_demands CASCADE;
DROP TABLE IF EXISTS public.tramds_stations CASCADE;
DROP TABLE IF EXISTS public.tramds_admin_profiles CASCADE;
DROP TABLE IF EXISTS public.tramds_wards CASCADE;
DROP TABLE IF EXISTS public.tramds_provinces CASCADE;
