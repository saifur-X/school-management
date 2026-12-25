-- =========================================================================
-- i MS School ERP v6.1 — Exact Database Storage Usage & Free Space RPC
-- 100% NON-DESTRUCTIVE (Zero DROP / TRUNCATE / DELETE — Safe on Live DBs)
--
-- Run this ONCE in:
--   1. Your Master Supabase DB (adds db_quota_mb column to school_licenses)
--   2. Every existing School's personal Supabase DB (enables exact MB usage)
--   (Fresh school DBs using updated supabase_NEW_SCHOOL_FULL_SETUP.sql already include this!)
-- =========================================================================

-- 1. Optional per-school DB quota column on Master DB directory (default 500 MB Free Tier)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'school_licenses'
  ) THEN
    ALTER TABLE public.school_licenses
      ADD COLUMN IF NOT EXISTS db_quota_mb INTEGER DEFAULT 500;
  END IF;
END $$;

-- 2. Read-only function returning exact Postgres database & table sizes (NO row contents leaked)
CREATE OR REPLACE FUNCTION public.get_db_storage_stats()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_bytes BIGINT := 0;
  v_public_bytes BIGINT := 0;
  v_storage_bytes BIGINT := 0;
  v_tables JSONB := '[]'::jsonb;
BEGIN
  SELECT pg_database_size(current_database()) INTO v_total_bytes;

  SELECT COALESCE(SUM(pg_total_relation_size(c.oid)), 0)
    INTO v_public_bytes
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r';

  SELECT COALESCE(
    jsonb_agg(t ORDER BY (t->>'bytes')::bigint DESC),
    '[]'::jsonb
  ) INTO v_tables
  FROM (
    SELECT jsonb_build_object(
      'table_name', c.relname,
      'bytes', pg_total_relation_size(c.oid),
      'row_estimate', GREATEST(c.reltuples::bigint, 0)
    ) AS t
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
  ) sub;

  -- Safely sum Supabase Storage bucket file sizes if storage schema is accessible
  BEGIN
    SELECT COALESCE(SUM((metadata->>'size')::bigint), 0)
      INTO v_storage_bytes
    FROM storage.objects
    WHERE metadata ? 'size' AND (metadata->>'size') ~ '^[0-9]+$';
  EXCEPTION WHEN OTHERS THEN
    v_storage_bytes := 0;
  END;

  RETURN jsonb_build_object(
    'total_bytes', v_total_bytes,
    'public_tables_bytes', v_public_bytes,
    'storage_objects_bytes', v_storage_bytes,
    'tables', v_tables,
    'measured_at', NOW()
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_db_storage_stats() TO anon, authenticated;
