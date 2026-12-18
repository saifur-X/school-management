-- =========================================================================
-- i MS v2.4.0 Database Migration (Safe & Idempotent — Run in Supabase SQL Editor)
-- Adds: School UPI ID, UPI Payment Verification, Expense Cashbook,
--       Staff Payroll, Homework & Study Notes, and Weekly Timetable
-- =========================================================================

-- 1. Add UPI ID column to school_settings
ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS upi_id TEXT DEFAULT '';

-- 2. UPI Fee Payment Verification Requests (Student Portal -> Admin Approve)
CREATE TABLE IF NOT EXISTS public.upi_payments (
  id BIGSERIAL PRIMARY KEY,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '',
  student_class TEXT NOT NULL DEFAULT '',
  fee_type TEXT NOT NULL DEFAULT 'Tuition Fee',
  amount NUMERIC NOT NULL DEFAULT 0,
  utr_number TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. School Expense & Cashbook Register
CREATE TABLE IF NOT EXISTS public.school_expenses (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  amount NUMERIC NOT NULL DEFAULT 0,
  expense_date TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Staff Monthly Salary Payroll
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
  UNIQUE(staff_id, salary_month)
);

-- 5. Homework & Study Notes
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

-- 6. Weekly Class & Teacher Timetable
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

-- Enable open RLS policies matching existing i MS tables
ALTER TABLE public.upi_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_payroll ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetables ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'upi_payments' AND policyname = 'ims_upi_payments_all') THEN
    CREATE POLICY ims_upi_payments_all ON public.upi_payments FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'school_expenses' AND policyname = 'ims_school_expenses_all') THEN
    CREATE POLICY ims_school_expenses_all ON public.school_expenses FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'staff_payroll' AND policyname = 'ims_staff_payroll_all') THEN
    CREATE POLICY ims_staff_payroll_all ON public.staff_payroll FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'homework' AND policyname = 'ims_homework_all') THEN
    CREATE POLICY ims_homework_all ON public.homework FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'timetables' AND policyname = 'ims_timetables_all') THEN
    CREATE POLICY ims_timetables_all ON public.timetables FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- =========================================================================
-- i MS v3.1.0 Payment Screenshot OCR & Auto-Delete Migration
-- Run once in Supabase Dashboard -> SQL Editor (100% Safe & Idempotent)
-- =========================================================================

-- 1. Add screenshot & verification columns to upi_payments
ALTER TABLE public.upi_payments
  ADD COLUMN IF NOT EXISTS screenshot_data TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS screenshot_url TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ DEFAULT NULL;

-- 2. Database-level Auto-Delete Trigger:
-- Whenever status becomes 'Approved' or 'Rejected', permanently wipe screenshot!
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

DROP TRIGGER IF EXISTS trg_auto_delete_upi_screenshot ON public.upi_payments;
CREATE TRIGGER trg_auto_delete_upi_screenshot
  BEFORE UPDATE ON public.upi_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.clear_upi_screenshot_on_verify();

-- 3. Clean up any already-verified rows just in case
UPDATE public.upi_payments
SET screenshot_data = NULL,
    screenshot_url = NULL,
    verified_at = COALESCE(verified_at, NOW())
WHERE status IN ('Approved', 'Rejected')
  AND (screenshot_data IS NOT NULL OR screenshot_url IS NOT NULL);
