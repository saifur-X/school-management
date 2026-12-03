-- =========================================================
-- School Management System — Supabase PostgreSQL Schema
-- Run once in Supabase Dashboard -> SQL Editor
-- =========================================================

-- 1. School Profile & Branding Settings (Single Row, id = 1)
CREATE TABLE IF NOT EXISTS school_settings (
  id integer PRIMARY KEY DEFAULT 1,
  school_name text,
  address text,
  phone text,
  alternate_phone text,
  email text,
  website text,
  logo_url text,
  cover_url text,
  estd_year text,
  reg_no text,
  principal_name text,
  board text,
  medium text,
  updated_at timestamptz DEFAULT now()
);

-- 2. Class Academic & Fee Configuration
CREATE TABLE IF NOT EXISTS class_configs (
  class_name text PRIMARY KEY,
  academic_year text DEFAULT '2026',
  start_month integer DEFAULT 1,
  subjects jsonb DEFAULT '[]'::jsonb,
  admission_fee numeric DEFAULT 0,
  tuition_fee numeric DEFAULT 0,
  exam1_fee numeric DEFAULT 0,
  exam2_fee numeric DEFAULT 0,
  exam3_fee numeric DEFAULT 0,
  custom_fee numeric DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

-- 3. Students Directory
CREATE TABLE IF NOT EXISTS students (
  id bigserial PRIMARY KEY,
  unique_id integer UNIQUE,
  roll_no integer,
  name text NOT NULL,
  father_name text,
  mother_name text,
  dob date,
  student_class text NOT NULL,
  phone text,
  email text,
  blood_group text,
  address text,
  gender text DEFAULT 'Male',
  photo_url text,
  aadhar_no text,
  religion text,
  category text DEFAULT 'General',
  status text DEFAULT 'Active',
  passout_year text,
  transfer_date timestamptz,
  tc_reason text,
  agreed_monthly_fee numeric,
  agreed_admission_fee numeric,
  created_at timestamptz DEFAULT now()
);

-- 4. Staff & Teachers (with Granular Permissions JSONB)
CREATE TABLE IF NOT EXISTS staff (
  id bigserial PRIMARY KEY,
  name text NOT NULL,
  role text DEFAULT 'Teacher',
  phone text NOT NULL,
  password text NOT NULL,
  salary numeric DEFAULT 0,
  status text DEFAULT 'Active',
  permissions jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Ensure permissions column exists on pre-existing staff tables
ALTER TABLE staff ADD COLUMN IF NOT EXISTS permissions jsonb DEFAULT '{}'::jsonb;

-- 5. ERP Fee Transactions & Receipts
CREATE TABLE IF NOT EXISTS erp_transactions (
  id bigserial PRIMARY KEY,
  student_id bigint REFERENCES students(id) ON DELETE CASCADE,
  fee_type text NOT NULL,
  amount numeric DEFAULT 0,
  discount numeric DEFAULT 0,
  final_amount numeric DEFAULT 0,
  paid_amount numeric DEFAULT 0,
  pending_amount numeric DEFAULT 0,
  status text DEFAULT 'Paid',
  created_at timestamptz DEFAULT now()
);

-- 6. Daily Attendance Records (Students & Staff)
CREATE TABLE IF NOT EXISTS attendance (
  id bigserial PRIMARY KEY,
  student_id bigint NOT NULL,
  class_name text NOT NULL,
  date date NOT NULL,
  status text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (student_id, date)
);

-- 7. Attendance Day Schedule Types (Class Day / Exam Day / Class Off / Holiday)
CREATE TABLE IF NOT EXISTS attendance_day_types (
  date date PRIMARY KEY,
  day_type text NOT NULL DEFAULT 'Class Day'
);

-- 8. Exam Marksheets
CREATE TABLE IF NOT EXISTS marksheets (
  id bigserial PRIMARY KEY,
  student_id bigint REFERENCES students(id) ON DELETE CASCADE,
  class_name text NOT NULL,
  exam_name text NOT NULL,
  marks_data jsonb DEFAULT '{}'::jsonb,
  updated_at timestamptz DEFAULT now(),
  UNIQUE (student_id, exam_name)
);

-- 9. Official School Notices
CREATE TABLE IF NOT EXISTS notices (
  id bigserial PRIMARY KEY,
  title text NOT NULL,
  content text NOT NULL,
  target_class text DEFAULT 'All',
  publish_date date DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);
