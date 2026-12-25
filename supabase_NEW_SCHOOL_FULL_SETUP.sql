-- =========================================================================
-- i MS School ERP — ALL-IN-ONE NEW SCHOOL SUPABASE SETUP SQL (v5.5.0)
-- =========================================================================
-- Use this SINGLE file whenever you create a brand-new Supabase project
-- for a new client school!
--
-- Features:
--   • Creates ALL 17 required tables (Web + Native Android + Owner Panel)
--   • Includes v2.4 (UPI/Cashbook/Payroll/Homework/Timetable), v3.1 (OCR
--     auto-delete trigger), v5.3/v5.4 (Owner licensing), and v5.5
--     (White-label login, full school details, profile_edit locked by default)
--   • Adds fast performance indexes (lower RAM & egress on Free Tier)
--   • 100% IDEMPOTENT & NON-DESTRUCTIVE (ZERO DROP / TRUNCATE / DELETE)
--
-- How to run:
--   1. Create a new Supabase project for the school
--   2. Open Supabase Dashboard -> SQL Editor -> New Query
--   3. Paste this entire file and click "Run"
--   4. Go to Project Settings -> API -> copy Project URL & anon public key
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. CORE SCHOOL TABLES
-- -------------------------------------------------------------------------

-- 1.1 School Profile & Branding Settings (Single Row, id = 1)
CREATE TABLE IF NOT EXISTS public.school_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  school_name TEXT,
  address TEXT,
  phone TEXT,
  alternate_phone TEXT,
  email TEXT,
  website TEXT,
  logo_url TEXT,
  cover_url TEXT,
  estd_year TEXT,
  reg_no TEXT,
  principal_name TEXT,
  board TEXT,
  medium TEXT,
  upi_id TEXT DEFAULT '',
  client_code TEXT DEFAULT 'IMS-SCH-001',
  affiliation_note TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS upi_id TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT 'IMS-SCH-001',
  ADD COLUMN IF NOT EXISTS affiliation_note TEXT DEFAULT '';

-- 1.2 Class Academic & Fee Configuration
CREATE TABLE IF NOT EXISTS public.class_configs (
  class_name TEXT PRIMARY KEY,
  academic_year TEXT DEFAULT '2026',
  start_month INTEGER DEFAULT 1,
  subjects JSONB DEFAULT '[]'::jsonb,
  admission_fee NUMERIC DEFAULT 0,
  tuition_fee NUMERIC DEFAULT 0,
  exam1_fee NUMERIC DEFAULT 0,
  exam2_fee NUMERIC DEFAULT 0,
  exam3_fee NUMERIC DEFAULT 0,
  custom_fee NUMERIC DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1.3 Students Directory
CREATE TABLE IF NOT EXISTS public.students (
  id BIGSERIAL PRIMARY KEY,
  unique_id INTEGER UNIQUE,
  roll_no INTEGER,
  name TEXT NOT NULL,
  father_name TEXT,
  mother_name TEXT,
  dob DATE,
  student_class TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  blood_group TEXT,
  address TEXT,
  gender TEXT DEFAULT 'Male',
  photo_url TEXT,
  aadhar_no TEXT,
  religion TEXT,
  category TEXT DEFAULT 'General',
  status TEXT DEFAULT 'Active',
  passout_year TEXT,
  transfer_date TIMESTAMPTZ,
  tc_reason TEXT,
  agreed_monthly_fee NUMERIC,
  agreed_admission_fee NUMERIC,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1.4 Staff & Teachers (with Granular Permissions JSONB)
CREATE TABLE IF NOT EXISTS public.staff (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT DEFAULT 'Teacher',
  phone TEXT NOT NULL,
  password TEXT NOT NULL,
  salary NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'Active',
  permissions JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.staff
  ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{}'::jsonb;

-- 1.5 ERP Fee Transactions & Receipts
CREATE TABLE IF NOT EXISTS public.erp_transactions (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT REFERENCES public.students(id) ON DELETE CASCADE,
  fee_type TEXT NOT NULL,
  amount NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  final_amount NUMERIC DEFAULT 0,
  paid_amount NUMERIC DEFAULT 0,
  pending_amount NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'Paid',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1.6 Daily Attendance Records (Students & Staff)
CREATE TABLE IF NOT EXISTS public.attendance (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL,
  class_name TEXT NOT NULL,
  date DATE NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (student_id, date)
);

-- 1.7 Attendance Day Schedule Types (Class Day / Exam Day / Class Off / Holiday)
CREATE TABLE IF NOT EXISTS public.attendance_day_types (
  date DATE PRIMARY KEY,
  day_type TEXT NOT NULL DEFAULT 'Class Day'
);

-- 1.8 Exam Marksheets
CREATE TABLE IF NOT EXISTS public.marksheets (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT REFERENCES public.students(id) ON DELETE CASCADE,
  class_name TEXT NOT NULL,
  exam_name TEXT NOT NULL,
  marks_data JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (student_id, exam_name)
);

-- 1.9 Official School Notices
CREATE TABLE IF NOT EXISTS public.notices (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  target_class TEXT DEFAULT 'All',
  publish_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- -------------------------------------------------------------------------
-- 2. FINANCE, PAYROLL, UPI & CLASSROOM TABLES (v2.4 + v3.1)
-- -------------------------------------------------------------------------

-- 2.1 UPI Fee Payment Verification Requests
CREATE TABLE IF NOT EXISTS public.upi_payments (
  id BIGSERIAL PRIMARY KEY,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '',
  student_class TEXT NOT NULL DEFAULT '',
  fee_type TEXT NOT NULL DEFAULT 'Tuition Fee',
  amount NUMERIC NOT NULL DEFAULT 0,
  utr_number TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending',
  screenshot_data TEXT DEFAULT NULL,
  screenshot_url TEXT DEFAULT NULL,
  verified_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.upi_payments
  ADD COLUMN IF NOT EXISTS screenshot_data TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS screenshot_url TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ DEFAULT NULL;

-- Auto-delete screenshot once payment is Approved or Rejected
CREATE OR REPLACE FUNCTION public.clear_upi_screenshot_on_verify()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status IN ('Approved', 'Rejected') THEN
    NEW.screenshot_data := NULL;
    NEW.screenshot_url := NULL;
    NEW.verified_at := COALESCE(NEW.verified_at, NOW());
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_auto_delete_upi_screenshot'
      AND tgrelid = 'public.upi_payments'::regclass
  ) THEN
    CREATE TRIGGER trg_auto_delete_upi_screenshot
      BEFORE UPDATE ON public.upi_payments
      FOR EACH ROW
      EXECUTE FUNCTION public.clear_upi_screenshot_on_verify();
  END IF;
END $$;

-- 2.2 School Expense & Cashbook Register
CREATE TABLE IF NOT EXISTS public.school_expenses (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  amount NUMERIC NOT NULL DEFAULT 0,
  expense_date TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.3 Staff Monthly Salary Payroll
CREATE TABLE IF NOT EXISTS public.staff_payroll (
  id BIGSERIAL PRIMARY KEY,
  staff_id TEXT NOT NULL,
  staff_name TEXT NOT NULL DEFAULT '',
  staff_role TEXT NOT NULL DEFAULT 'Teacher',
  salary_month TEXT NOT NULL,
  base_salary NUMERIC NOT NULL DEFAULT 0,
  bonus NUMERIC NOT NULL DEFAULT 0,
  deduction NUMERIC NOT NULL DEFAULT 0,
  net_salary NUMERIC NOT NULL DEFAULT 0,
  present_days INT NOT NULL DEFAULT 0,
  absent_days INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Paid',
  paid_date TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (staff_id, salary_month)
);

-- 2.4 Homework & Study Notes
CREATE TABLE IF NOT EXISTS public.homework (
  id BIGSERIAL PRIMARY KEY,
  class_name TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  attachment_url TEXT DEFAULT '',
  due_date TEXT DEFAULT '',
  teacher_name TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.5 Weekly Class & Teacher Timetable
CREATE TABLE IF NOT EXISTS public.timetables (
  id BIGSERIAL PRIMARY KEY,
  class_name TEXT NOT NULL,
  day_of_week TEXT NOT NULL,
  period_no INT NOT NULL DEFAULT 1,
  time_slot TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  teacher_name TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------------------------
-- 3. OWNER CONTROL, WHITE-LABEL BRANDING & LICENSING TABLES (v5.3 - v5.5)
-- -------------------------------------------------------------------------

-- 3.1 Owner Settings, Software Branding & Active Instance License (id = 1)
CREATE TABLE IF NOT EXISTS public.developer_controls (
  id INTEGER PRIMARY KEY DEFAULT 1,
  client_code TEXT DEFAULT 'IMS-SCH-001',
  software_name TEXT DEFAULT 'i MS School ERP',
  software_logo_url TEXT DEFAULT '',
  software_tagline TEXT DEFAULT 'Cloud School Management Platform',
  license_plan TEXT NOT NULL DEFAULT 'Pro',
  license_status TEXT NOT NULL DEFAULT 'active',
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
    "profile_edit": false,
    "student_portal": true
  }'::jsonb,
  registered_schools JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_backup_at TIMESTAMPTZ DEFAULT NULL,
  last_backup_summary JSONB DEFAULT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT developer_controls_singleton CHECK (id = 1)
);

ALTER TABLE public.developer_controls
  ADD COLUMN IF NOT EXISTS software_name TEXT DEFAULT 'i MS School ERP',
  ADD COLUMN IF NOT EXISTS software_logo_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS software_tagline TEXT DEFAULT 'Cloud School Management Platform';

INSERT INTO public.developer_controls (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 3.2 School Licenses & Activation Keys (no plaintext passwords ever stored)
CREATE TABLE IF NOT EXISTS public.school_licenses (
  id BIGSERIAL PRIMARY KEY,
  client_code TEXT NOT NULL UNIQUE,
  license_key TEXT NOT NULL UNIQUE,
  school_name TEXT NOT NULL,
  logo_url TEXT DEFAULT '',
  cover_url TEXT DEFAULT '',
  estd_year TEXT DEFAULT '',
  principal_name TEXT DEFAULT '',
  address TEXT DEFAULT '',
  city TEXT DEFAULT '',
  reg_no TEXT DEFAULT '',
  board TEXT DEFAULT '',
  medium TEXT DEFAULT '',
  upi_id TEXT DEFAULT '',
  contact_name TEXT DEFAULT '',
  contact_phone TEXT DEFAULT '',
  alternate_phone TEXT DEFAULT '',
  contact_email TEXT DEFAULT '',
  website TEXT DEFAULT '',
  admin_email TEXT DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'Pro',
  price NUMERIC DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending_activation',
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
    "profile_edit": false,
    "student_portal": true
  }'::jsonb,
  activated_at TIMESTAMPTZ DEFAULT NULL,
  activated_domain TEXT DEFAULT '',
  activation_count INTEGER NOT NULL DEFAULT 0,
  supabase_url TEXT DEFAULT '',
  supabase_anon_key TEXT DEFAULT '',
  template_settings JSONB DEFAULT '{"id_card_template":"royal_navy","marksheet_template":"imperial_gold","academic_session":"2026-27","school_motto":"Knowledge · Discipline · Excellence","principal_label":"Principal / Headmaster","show_id_back":true,"show_seal":true}'::jsonb,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.school_licenses
  ADD COLUMN IF NOT EXISTS logo_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS cover_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS estd_year TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS principal_name TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS alternate_phone TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS website TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS admin_email TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS supabase_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS supabase_anon_key TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS template_settings JSONB DEFAULT '{"id_card_template":"royal_navy","marksheet_template":"imperial_gold","academic_session":"2026-27","school_motto":"Knowledge · Discipline · Excellence","principal_label":"Principal / Headmaster","show_id_back":true,"show_seal":true}'::jsonb;

ALTER TABLE public.developer_controls
  ADD COLUMN IF NOT EXISTS template_settings JSONB DEFAULT '{"id_card_template":"royal_navy","marksheet_template":"imperial_gold","academic_session":"2026-27","school_motto":"Knowledge · Discipline · Excellence","principal_label":"Principal / Headmaster","show_id_back":true,"show_seal":true}'::jsonb;

-- 3.3 Append-Only Owner & Safety Audit Log
CREATE TABLE IF NOT EXISTS public.developer_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  action TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'Owner',
  summary TEXT NOT NULL DEFAULT '',
  meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -------------------------------------------------------------------------
-- 4. PERFORMANCE INDEXES (Faster queries + lower Free Tier RAM/egress)
-- -------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_students_class_status ON public.students (student_class, status);
CREATE INDEX IF NOT EXISTS idx_attendance_date_class ON public.attendance (date, class_name);
CREATE INDEX IF NOT EXISTS idx_erp_tx_student_id ON public.erp_transactions (student_id);
CREATE INDEX IF NOT EXISTS idx_marksheets_class_exam ON public.marksheets (class_name, exam_name);
CREATE INDEX IF NOT EXISTS idx_upi_payments_status ON public.upi_payments (status);
CREATE INDEX IF NOT EXISTS idx_homework_class ON public.homework (class_name);
CREATE INDEX IF NOT EXISTS idx_timetables_class ON public.timetables (class_name, period_no);

-- -------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY (Open app-compatible policies across all 17 tables)
-- Note: For strict API-level hardening later, replace USING (true) policies
--       with Supabase Auth role checks.
-- -------------------------------------------------------------------------
ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_day_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marksheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upi_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_payroll ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.developer_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.developer_audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
  tbls TEXT[] := ARRAY[
    'school_settings', 'class_configs', 'students', 'staff',
    'erp_transactions', 'attendance', 'attendance_day_types',
    'marksheets', 'notices', 'upi_payments', 'school_expenses',
    'staff_payroll', 'homework', 'timetables',
    'developer_controls', 'school_licenses', 'developer_audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = tbl
        AND policyname = 'ims_' || tbl || '_all'
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL USING (true) WITH CHECK (true)',
        'ims_' || tbl || '_all',
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- -------------------------------------------------------------------------
-- 6. v6.0.0 ID-ONLY LOGIN, 3-LETTER PREFIX ISOLATION & CLOUD FEATURE TABLES
-- -------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'students'
      AND column_name = 'unique_id' AND data_type <> 'text'
  ) THEN
    ALTER TABLE public.students ALTER COLUMN unique_id TYPE TEXT USING unique_id::text;
  END IF;
END $$;

ALTER TABLE public.developer_controls
  ADD COLUMN IF NOT EXISTS dev_owner_id TEXT DEFAULT 'OWNER';

ALTER TABLE public.school_licenses
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS admin_login_id TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS admin_password_hash TEXT DEFAULT '';

ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS admin_login_id TEXT DEFAULT '';

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS portal_password_hash TEXT DEFAULT '';

ALTER TABLE public.staff
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS staff_id_code TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS password_hash TEXT DEFAULT '';

ALTER TABLE public.notices ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';
ALTER TABLE public.erp_transactions ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';
ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';
ALTER TABLE public.marksheets ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';
ALTER TABLE public.upi_payments ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';
ALTER TABLE public.school_expenses ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';
ALTER TABLE public.staff_payroll ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';
ALTER TABLE public.homework ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';
ALTER TABLE public.timetables ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '', ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS public.calendar_events (
  id BIGSERIAL PRIMARY KEY,
  client_code TEXT NOT NULL DEFAULT 'DEFAULT',
  title TEXT NOT NULL,
  event_date DATE NOT NULL,
  category TEXT NOT NULL DEFAULT 'Event',
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.visitor_logs (
  id BIGSERIAL PRIMARY KEY,
  client_code TEXT NOT NULL DEFAULT 'DEFAULT',
  pass_no TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  purpose TEXT DEFAULT 'Parent Inquiry',
  meeting_with TEXT DEFAULT 'Principal',
  id_proof TEXT DEFAULT '',
  in_time TEXT DEFAULT '',
  out_time TEXT DEFAULT '',
  visit_date DATE DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'Inside',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.library_books (
  id BIGSERIAL PRIMARY KEY,
  client_code TEXT NOT NULL DEFAULT 'DEFAULT',
  title TEXT NOT NULL,
  author TEXT DEFAULT '',
  code TEXT DEFAULT '',
  copies INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.library_issues (
  id BIGSERIAL PRIMARY KEY,
  client_code TEXT NOT NULL DEFAULT 'DEFAULT',
  book_id BIGINT REFERENCES public.library_books(id) ON DELETE CASCADE,
  book_title TEXT NOT NULL,
  student_name TEXT NOT NULL,
  issued_at DATE DEFAULT CURRENT_DATE,
  due_date DATE,
  returned BOOLEAN NOT NULL DEFAULT FALSE,
  returned_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_students_prefix_uid ON public.students (school_prefix, unique_id);
CREATE INDEX IF NOT EXISTS idx_staff_prefix_code ON public.staff (school_prefix, staff_id_code);
CREATE INDEX IF NOT EXISTS idx_school_licenses_prefix ON public.school_licenses (school_prefix);
CREATE INDEX IF NOT EXISTS idx_calendar_events_school ON public.calendar_events (client_code, event_date);
CREATE INDEX IF NOT EXISTS idx_visitor_logs_school ON public.visitor_logs (client_code, visit_date);
CREATE INDEX IF NOT EXISTS idx_library_books_school ON public.library_books (client_code);
CREATE INDEX IF NOT EXISTS idx_library_issues_school ON public.library_issues (client_code, returned);

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_issues ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
  tbls TEXT[] := ARRAY['calendar_events', 'visitor_logs', 'library_books', 'library_issues'];
BEGIN
  FOREACH tbl IN ARRAY tbls LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl AND policyname = 'ims_' || tbl || '_all'
    ) THEN
      EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL USING (true) WITH CHECK (true)', 'ims_' || tbl || '_all', tbl);
    END IF;
  END LOOP;
END $$;

-- =========================================================================
-- v6.1 ADDITION: Exact Database Storage Usage & Free Space RPC
-- =========================================================================
ALTER TABLE public.school_licenses
  ADD COLUMN IF NOT EXISTS db_quota_mb INTEGER DEFAULT 500;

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

-- =========================================================================
-- SETUP COMPLETE! Next:
--   1. Supabase -> Project Settings -> API: copy Project URL & anon key
--   2. Open https://<your-site>/owner to register schools (auto 3-letter prefix,
--      School ID, Admin Login ID & Password — zero email confirmation needed!)
-- =========================================================================
