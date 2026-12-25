-- =========================================================================
-- i MS v5.6.0 — Single-Website Multi-Supabase Project Directory Migration
-- 100% NON-DESTRUCTIVE & IDEMPOTENT (Run ONCE on your MASTER Supabase DB)
-- ZERO DROP, ZERO TRUNCATE, ZERO DELETE!
-- =========================================================================
-- Adds each client school's own Supabase Project URL and PUBLIC anon key
-- to public.school_licenses so ONE website can route every school to its
-- own completely separate Supabase Free database via School Code!
--
-- IMPORTANT: Store ONLY the public `anon` / `publishable` key here.
-- NEVER paste a `service_role` key!

ALTER TABLE public.school_licenses
  ADD COLUMN IF NOT EXISTS supabase_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS supabase_anon_key TEXT DEFAULT '';
