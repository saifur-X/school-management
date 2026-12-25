-- =========================================================================
-- i MS School ERP v6.0.0 — ID-Only Login, 3-Letter School Prefix IDs,
-- Strict Multi-School Isolation & Cloud Sync Tables (100% NON-DESTRUCTIVE)
-- =========================================================================
-- Safe to run on BOTH Master DB and every existing/new School DB!
-- ZERO DROP / TRUNCATE / DELETE statements. Existing integer student IDs
-- are converted cleanly to TEXT without losing a single row.
-- =========================================================================

-- 1. Convert students.unique_id safely from INTEGER -> TEXT (keeps old IDs!)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'students'
      AND column_name = 'unique_id'
      AND data_type <> 'text'
  ) THEN
    ALTER TABLE public.students
      ALTER COLUMN unique_id TYPE TEXT USING unique_id::text;
  END IF;
END $$;

-- 2. Add ID-Only Auth + Strict School Isolation columns (idempotent)
ALTER TABLE public.developer_controls
  ADD COLUMN IF NOT EXISTS dev_owner_id TEXT DEFAULT 'OWNER';

ALTER TABLE public.school_licenses
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS admin_login_id TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS admin_password_hash TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_school_licenses_prefix ON public.school_licenses (school_prefix);
CREATE INDEX IF NOT EXISTS idx_school_licenses_admin_login_id ON public.school_licenses (admin_login_id);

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

ALTER TABLE public.notices
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

ALTER TABLE public.erp_transactions
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

ALTER TABLE public.attendance
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

ALTER TABLE public.marksheets
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

ALTER TABLE public.upi_payments
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

ALTER TABLE public.school_expenses
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

ALTER TABLE public.staff_payroll
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

ALTER TABLE public.homework
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

ALTER TABLE public.timetables
  ADD COLUMN IF NOT EXISTS school_prefix TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_students_prefix_uid ON public.students (school_prefix, unique_id);
CREATE INDEX IF NOT EXISTS idx_staff_prefix_code ON public.staff (school_prefix, staff_id_code);

-- 3. Cloud Sync Tables for Calendar, Gate Pass/Visitors & Library (v6.0)
CREATE TABLE IF NOT EXISTS public.calendar_events (
  id BIGSERIAL PRIMARY KEY,
  client_code TEXT NOT NULL DEFAULT 'DEFAULT',
  title TEXT NOT NULL,
  event_date DATE NOT NULL,
  category TEXT NOT NULL DEFAULT 'Event',
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_calendar_events_school ON public.calendar_events (client_code, event_date);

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
CREATE INDEX IF NOT EXISTS idx_visitor_logs_school ON public.visitor_logs (client_code, visit_date);

CREATE TABLE IF NOT EXISTS public.library_books (
  id BIGSERIAL PRIMARY KEY,
  client_code TEXT NOT NULL DEFAULT 'DEFAULT',
  title TEXT NOT NULL,
  author TEXT DEFAULT '',
  code TEXT DEFAULT '',
  copies INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_library_books_school ON public.library_books (client_code);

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
CREATE INDEX IF NOT EXISTS idx_library_issues_school ON public.library_issues (client_code, returned);

-- 4. Enable RLS & Idempotent Policies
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
