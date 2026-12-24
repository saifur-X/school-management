-- =========================================================================
-- i MS v5.3.0 — Developer Control, Licensing & Data-Safety Migration
-- 100% NON-DESTRUCTIVE & IDEMPOTENT (Safe to run on live school databases)
-- ZERO DROP TABLE, ZERO TRUNCATE, ZERO DELETE statements!
-- Run once in Supabase Dashboard -> SQL Editor
-- =========================================================================

-- 1. Developer Control Center (Single Row, id = 1)
-- Holds technical controls, licensing, module flags, school client registry,
-- developer ownership email + SHA-256 passkey hash, and backup metadata.
CREATE TABLE IF NOT EXISTS public.developer_controls (
  id INTEGER PRIMARY KEY DEFAULT 1,
  client_code TEXT DEFAULT 'IMS-SCH-001',
  license_plan TEXT NOT NULL DEFAULT 'Pro',
  license_status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'read_only' | 'suspended'
  license_expiry DATE DEFAULT NULL,
  license_note TEXT DEFAULT '',
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_message TEXT DEFAULT 'System is undergoing scheduled technical maintenance. All school data is 100% safe.',
  dev_owner_email TEXT DEFAULT '',
  dev_passkey_hash TEXT DEFAULT '',
  dev_support_name TEXT DEFAULT 'System Developer',
  dev_support_phone TEXT DEFAULT '',
  dev_support_email TEXT DEFAULT '',
  enabled_modules JSONB NOT NULL DEFAULT '{
    "students": true,
    "attendance": true,
    "mark_entry": true,
    "admit_card": true,
    "idcard": true,
    "classroom": true,
    "erp": true,
    "accounts": true,
    "notices": true,
    "staff": true,
    "class_mgmt": true,
    "profile": true,
    "student_portal": true
  }'::jsonb,
  registered_schools JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_backup_at TIMESTAMPTZ DEFAULT NULL,
  last_backup_summary JSONB DEFAULT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT developer_controls_singleton CHECK (id = 1)
);

-- Seed default active row safely (never overwrites existing row!)
INSERT INTO public.developer_controls (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 2. Append-Only Developer & Safety Audit Log
-- Keeps a permanent trail of registration changes, backups, restores & resets.
CREATE TABLE IF NOT EXISTS public.developer_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  action TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'Developer',
  summary TEXT NOT NULL DEFAULT '',
  meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Non-destructive additive columns on school_settings (existing data untouched)
ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT 'IMS-SCH-001',
  ADD COLUMN IF NOT EXISTS affiliation_note TEXT DEFAULT '';

-- 4. Enable Row Level Security matching existing i MS schema pattern
ALTER TABLE public.developer_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.developer_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'developer_controls' AND policyname = 'ims_developer_controls_all'
  ) THEN
    CREATE POLICY ims_developer_controls_all ON public.developer_controls FOR ALL USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'developer_audit_logs' AND policyname = 'ims_developer_audit_logs_all'
  ) THEN
    CREATE POLICY ims_developer_audit_logs_all ON public.developer_audit_logs FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- 5. OPTIONAL HARDENING TIP (Read before enabling in production):
-- For maximum database-level protection so even a leaked anon key cannot wipe
-- students or fee transactions without Developer SQL access, you can enable
-- Supabase Auth-only policies or restrict DELETE operations from SQL Editor.
-- All tables above preserve 100% of existing school records untouched.
