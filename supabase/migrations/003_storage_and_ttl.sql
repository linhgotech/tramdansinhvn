-- ============================================================================
-- TRẠM DÂN SINH (tramdansinh.vn) - MIGRATION 003: STORAGE BUCKET & TTL AUTO-PURGE
-- Enforces 120KB WebP upload limit & 7-day automatic storage cleanup for Free Tier
-- ============================================================================

-- 1. Create dedicated storage bucket `tramds-incidents` (120KB max, WebP/JPEG/PNG allowed with WebP preferred)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'tramds-incidents',
  'tramds-incidents',
  TRUE,
  131072, -- 128KB hard server ceiling (Client targets <120KB WebP)
  ARRAY['image/webp', 'image/jpeg']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Storage RLS Policies on storage.objects scoped strictly to `tramds-incidents`
DROP POLICY IF EXISTS "tramds_incidents_bucket_public_read" ON storage.objects;
CREATE POLICY "tramds_incidents_bucket_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'tramds-incidents');

DROP POLICY IF EXISTS "tramds_incidents_bucket_anon_upload" ON storage.objects;
CREATE POLICY "tramds_incidents_bucket_anon_upload"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    bucket_id = 'tramds-incidents'
    AND (storage.foldername(name))[1] = 'reports'
    AND LOWER(storage.extension(name)) = 'webp'
  );

-- Deletes/updates on storage.objects are strictly reserved for service_role TTL cron

-- 3. RPC for Daily TTL Auto-Purge Cron (returns incident images older than N days)
CREATE OR REPLACE FUNCTION public.get_expired_incident_images(
  p_ttl_days INTEGER DEFAULT 7,
  p_limit INTEGER DEFAULT 200
)
RETURNS TABLE (
  incident_id UUID,
  image_path TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    i.id AS incident_id,
    i.image_path,
    i.created_at
  FROM public.tramds_incidents i
  WHERE i.image_path IS NOT NULL
    AND i.image_purged_at IS NULL
    AND i.created_at < NOW() - MAKE_INTERVAL(days => GREATEST(p_ttl_days, 1))
  ORDER BY i.created_at ASC
  LIMIT LEAST(GREATEST(p_limit, 1), 500);
$$;

REVOKE ALL ON FUNCTION public.get_expired_incident_images(INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_expired_incident_images(INTEGER, INTEGER)
  TO service_role;

-- 4. RPC to mark expired incidents status = 'expired' and prune very old call sessions (> 90 days)
CREATE OR REPLACE FUNCTION public.tramds_housekeeping_expire_incidents()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER;
BEGIN
  UPDATE public.tramds_incidents
  SET status = 'expired'
  WHERE status = 'active'
    AND expires_at < NOW();

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  -- Prune unreviewed expired call sessions older than 90 days to save 500MB DB space
  DELETE FROM public.tramds_call_sessions
  WHERE review_submitted = FALSE
    AND created_at < NOW() - INTERVAL '90 days';

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.tramds_housekeeping_expire_incidents()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tramds_housekeeping_expire_incidents()
  TO service_role;
