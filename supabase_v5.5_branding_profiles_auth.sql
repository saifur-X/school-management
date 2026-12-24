-- =========================================================================
-- i MS v5.5.0 — Software White-Label Login, Full School Registration,
--               Profile Edit Permission & Admin Provisioning Fields
-- 100% NON-DESTRUCTIVE & IDEMPOTENT (Safe on live school databases)
-- ZERO DROP TABLE, ZERO TRUNCATE, ZERO DELETE statements!
-- Run once in Supabase Dashboard -> SQL Editor
-- =========================================================================

-- 1. Owner Software Branding columns on developer_controls
-- Shown on /login (while school's own name & logo show AFTER login)
ALTER TABLE public.developer_controls
  ADD COLUMN IF NOT EXISTS software_name TEXT DEFAULT 'i MS School ERP',
  ADD COLUMN IF NOT EXISTS software_logo_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS software_tagline TEXT DEFAULT 'Cloud School Management Platform';

-- 2. Full School Details & Admin Email on school_licenses
-- Captured in /owner when onboarding a new school client; merged safely on /activate
ALTER TABLE public.school_licenses
  ADD COLUMN IF NOT EXISTS logo_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS cover_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS estd_year TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS principal_name TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS alternate_phone TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS website TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS admin_email TEXT DEFAULT '';

-- 3. Ensure school_settings optional columns exist (existing rows untouched)
ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT 'IMS-SCH-001',
  ADD COLUMN IF NOT EXISTS affiliation_note TEXT DEFAULT '';

-- Note: No passwords are ever stored in plaintext inside school_licenses.
-- School Admin login accounts are provisioned securely in Supabase Auth
-- (either by the school during /activate or by the Owner from /owner Handover Kit).
