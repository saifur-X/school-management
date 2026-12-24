-- =========================================================================
-- i MS v5.4.0 — Standalone Owner Panel & School License Activation SQL
-- 100% NON-DESTRUCTIVE & IDEMPOTENT (Safe to run on live databases)
-- ZERO DROP TABLE, ZERO TRUNCATE, ZERO DELETE statements!
-- Run once in Supabase Dashboard -> SQL Editor
-- =========================================================================

-- 1. Ensure developer_controls (Owner Settings & Active Instance License)
CREATE TABLE IF NOT EXISTS public.developer_controls (
  id INTEGER PRIMARY KEY DEFAULT 1,
  client_code TEXT DEFAULT 'IMS-SCH-001',
  license_plan TEXT NOT NULL DEFAULT 'Pro',
  license_status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'pending_activation' | 'read_only' | 'suspended'
  license_expiry DATE DEFAULT NULL,
  license_note TEXT DEFAULT '',
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_message TEXT DEFAULT 'System is undergoing scheduled technical maintenance. All school data is 100% safe.',
  dev_owner_email TEXT DEFAULT '',
  dev_passkey_hash TEXT DEFAULT '',
  dev_support_name TEXT DEFAULT 'Software Provider',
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

INSERT INTO public.developer_controls (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 2. Dedicated Client Licenses & Activation Keys Table
-- Tracks every school sold by the owner with its unique license key,
-- client code, modules, expiry, and activation status.
CREATE TABLE IF NOT EXISTS public.school_licenses (
  id BIGSERIAL PRIMARY KEY,
  client_code TEXT NOT NULL UNIQUE,
  license_key TEXT NOT NULL UNIQUE,
  school_name TEXT NOT NULL,
  city TEXT DEFAULT '',
  reg_no TEXT DEFAULT '',
  board TEXT DEFAULT '',
  medium TEXT DEFAULT '',
  upi_id TEXT DEFAULT '',
  contact_name TEXT DEFAULT '',
  contact_phone TEXT DEFAULT '',
  contact_email TEXT DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'Pro',
  price NUMERIC DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_activation', -- 'pending_activation' | 'active' | 'read_only' | 'suspended'
  expiry_date DATE DEFAULT NULL,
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
  activated_at TIMESTAMPTZ DEFAULT NULL,
  activated_domain TEXT DEFAULT '',
  activation_count INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Append-Only Owner & Safety Audit Log
CREATE TABLE IF NOT EXISTS public.developer_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  action TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'Owner',
  summary TEXT NOT NULL DEFAULT '',
  meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Additive optional columns on school_settings (existing rows untouched)
ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT 'IMS-SCH-001',
  ADD COLUMN IF NOT EXISTS affiliation_note TEXT DEFAULT '';

-- 5. Enable RLS matching existing project conventions
ALTER TABLE public.developer_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.developer_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='developer_controls' AND policyname='ims_developer_controls_all') THEN
    CREATE POLICY ims_developer_controls_all ON public.developer_controls FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='school_licenses' AND policyname='ims_school_licenses_all') THEN
    CREATE POLICY ims_school_licenses_all ON public.school_licenses FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='developer_audit_logs' AND policyname='ims_developer_audit_logs_all') THEN
    CREATE POLICY ims_developer_audit_logs_all ON public.developer_audit_logs FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
