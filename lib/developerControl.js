import { createClient } from '@supabase/supabase-js';
import {
  supabase,
  masterSupabase,
  isSupabaseConfigured,
  isServiceRoleKey,
  normalizeSupabaseUrl,
  getActiveSchoolConnection,
  setActiveSchoolConnection,
  createSchoolClient,
} from './supabase';
import {
  deriveSchoolPrefix,
  normalizeSchoolPrefix,
  generateSchoolCode,
  generateAdminLoginId,
  extractPrefixFromId,
  hashCredential,
} from './idSystem';

export const OWNER_SESSION_KEY = 'ims_owner_panel_session_v2';
export const DEVELOPER_LOCAL_CACHE_KEY = 'ims_developer_controls_cache_v1';
export const DEVELOPER_AUDIT_CACHE_KEY = 'ims_developer_audit_cache_v1';
export const LICENSES_LOCAL_CACHE_KEY = 'ims_school_licenses_cache_v1';

export const LICENSE_PLANS = ['Trial', 'Standard', 'Pro', 'Enterprise'];

export const LICENSE_STATUS_OPTIONS = [
  { id: 'active', label: 'Active', desc: 'Full normal access for the school' },
  { id: 'pending_activation', label: 'Pending Activation', desc: 'Waiting for school to activate using License Key' },
  { id: 'read_only', label: 'Read-Only', desc: 'School can view & print, renewal reminder shown' },
  { id: 'suspended', label: 'Suspended', desc: 'Portal paused cleanly (Zero data deleted)' },
];

export const DEVELOPER_MODULE_CATALOG = [
  { key: 'students', label: 'Students Directory', desc: 'Admission, edit, promotion, alumni & TC' },
  { key: 'attendance', label: 'Smart Attendance', desc: 'Daily roll call, barcode scan & monthly register' },
  { key: 'mark_entry', label: 'Mark Entry & Results', desc: 'Exam marks entry, grading & marksheets' },
  { key: 'admit_card', label: 'Exam Admit Cards', desc: 'Single & bulk printable exam admit cards' },
  { key: 'idcard', label: 'PVC ID Cards', desc: 'CR80 / A4 student & staff ID cards' },
  { key: 'classroom', label: 'Homework & Timetable', desc: 'Daily study notes & weekly schedules' },
  { key: 'erp', label: 'ERP Billing & Fees', desc: 'Fee collection, receipts, dues & UPI verification' },
  { key: 'accounts', label: 'Accounts & Payroll', desc: 'Expense cashbook & staff salary slips' },
  { key: 'notices', label: 'Notice Board', desc: 'Create & print official school notices' },
  { key: 'staff', label: 'Staff & Teachers', desc: 'Staff directory, salaries & permissions' },
  { key: 'class_mgmt', label: 'Class & Fee Config', desc: 'Academic session, subjects & fee setup' },
  { key: 'profile', label: 'School Profile (View)', desc: 'View school branding, registration & license info' },
  { key: 'profile_edit', label: 'Allow School Profile Edit', desc: 'Let School Admin edit school name, logo, address & contacts' },
  { key: 'student_portal', label: 'Student Portal', desc: 'Allow students/parents to log in & pay fees' },
];

// profile_edit defaults to FALSE so school profile stays locked unless Owner enables it
export const DEFAULT_ENABLED_MODULES = DEVELOPER_MODULE_CATALOG.reduce((acc, m) => {
  acc[m.key] = m.key !== 'profile_edit';
  return acc;
}, {});

export const DEFAULT_DEVELOPER_CONTROLS = {
  id: 1,
  client_code: 'IMS-SCH-001',
  software_name: 'i MS School ERP',
  software_logo_url: '',
  software_tagline: 'Cloud School Management Platform',
  license_plan: 'Pro',
  license_status: 'active',
  license_expiry: '',
  license_note: '',
  maintenance_mode: false,
  maintenance_message:
    'System is undergoing scheduled technical maintenance. All school data is 100% safe.',
  dev_owner_id: 'OWNER',
  dev_owner_email: '',
  dev_passkey_hash: '',
  dev_support_name: 'Software Provider',
  dev_support_phone: '',
  dev_support_email: '',
  enabled_modules: { ...DEFAULT_ENABLED_MODULES },
  registered_schools: [],
  last_backup_at: null,
  last_backup_summary: null,
  updated_at: null,
};

export const BACKUP_TABLES = [
  { name: 'school_settings', pk: 'id', label: 'School Registration' },
  { name: 'class_configs', pk: 'class_name', label: 'Class & Fee Config' },
  { name: 'students', pk: 'id', label: 'Students Directory' },
  { name: 'staff', pk: 'id', label: 'Staff & Teachers' },
  { name: 'erp_transactions', pk: 'id', label: 'Fee Transactions' },
  { name: 'upi_payments', pk: 'id', label: 'UPI Payments' },
  { name: 'attendance', pk: 'id', label: 'Attendance Records' },
  { name: 'attendance_day_types', pk: 'date', label: 'Attendance Day Types' },
  { name: 'marksheets', pk: 'id', label: 'Exam Marksheets' },
  { name: 'notices', pk: 'id', label: 'Notices' },
  { name: 'school_expenses', pk: 'id', label: 'School Expenses' },
  { name: 'staff_payroll', pk: 'id', label: 'Staff Payroll' },
  { name: 'homework', pk: 'id', label: 'Homework Notes' },
  { name: 'timetables', pk: 'id', label: 'Timetables' },
  { name: 'calendar_events', pk: 'id', label: 'Academic Calendar' },
  { name: 'visitor_logs', pk: 'id', label: 'Gate Pass & Visitors' },
  { name: 'library_books', pk: 'id', label: 'Library Books' },
  { name: 'library_issues', pk: 'id', label: 'Library Issues' },
  { name: 'school_licenses', pk: 'id', label: 'School Licenses' },
];

const RESTORE_ORDER = [
  'school_settings',
  'school_licenses',
  'class_configs',
  'students',
  'staff',
  'erp_transactions',
  'upi_payments',
  'attendance',
  'attendance_day_types',
  'marksheets',
  'notices',
  'school_expenses',
  'staff_payroll',
  'homework',
  'timetables',
  'calendar_events',
  'visitor_logs',
  'library_books',
  'library_issues',
];

export const DEVELOPER_SQL_MIGRATION = `-- i MS v5.6.0 Single-Website Multi-Supabase Directory SQL (100% Non-Destructive)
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
  enabled_modules JSONB NOT NULL DEFAULT '${JSON.stringify(DEFAULT_ENABLED_MODULES)}'::jsonb,
  registered_schools JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_backup_at TIMESTAMPTZ DEFAULT NULL,
  last_backup_summary JSONB DEFAULT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT developer_controls_singleton CHECK (id = 1)
);
INSERT INTO public.developer_controls (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.developer_controls
  ADD COLUMN IF NOT EXISTS software_name TEXT DEFAULT 'i MS School ERP',
  ADD COLUMN IF NOT EXISTS software_logo_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS software_tagline TEXT DEFAULT 'Cloud School Management Platform';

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
  enabled_modules JSONB NOT NULL DEFAULT '${JSON.stringify(DEFAULT_ENABLED_MODULES)}'::jsonb,
  activated_at TIMESTAMPTZ DEFAULT NULL,
  activated_domain TEXT DEFAULT '',
  activation_count INTEGER NOT NULL DEFAULT 0,
  supabase_url TEXT DEFAULT '',
  supabase_anon_key TEXT DEFAULT '',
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
  ADD COLUMN IF NOT EXISTS supabase_anon_key TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS public.developer_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  action TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'Owner',
  summary TEXT NOT NULL DEFAULT '',
  meta JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.school_settings
  ADD COLUMN IF NOT EXISTS client_code TEXT DEFAULT 'IMS-SCH-001',
  ADD COLUMN IF NOT EXISTS affiliation_note TEXT DEFAULT '';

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
END $$;`;

export function normalizeDeveloperControls(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DEVELOPER_CONTROLS, enabled_modules: { ...DEFAULT_ENABLED_MODULES }, registered_schools: [] };
  }
  const mergedModules = { ...DEFAULT_ENABLED_MODULES };
  if (raw.enabled_modules && typeof raw.enabled_modules === 'object') {
    DEVELOPER_MODULE_CATALOG.forEach(({ key }) => {
      if (typeof raw.enabled_modules[key] === 'boolean') {
        mergedModules[key] = raw.enabled_modules[key];
      }
    });
  }
  const schools = Array.isArray(raw.registered_schools) ? raw.registered_schools : [];
  return {
    ...DEFAULT_DEVELOPER_CONTROLS,
    ...raw,
    id: 1,
    software_name: raw.software_name || DEFAULT_DEVELOPER_CONTROLS.software_name,
    software_logo_url: raw.software_logo_url || '',
    software_tagline: raw.software_tagline || DEFAULT_DEVELOPER_CONTROLS.software_tagline,
    license_expiry: raw.license_expiry || '',
    enabled_modules: mergedModules,
    registered_schools: schools,
  };
}

export async function hashPasskey(plain) {
  const text = `ims-dev-salt-v5:${String(plain || '').trim()}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function verifyPasskey(plain, storedHash) {
  if (!plain || !storedHash) return false;
  const candidate = await hashPasskey(plain);
  return candidate === storedHash;
}

export function getDeveloperSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(OWNER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.active) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setDeveloperSession(meta = {}) {
  if (typeof window === 'undefined') return null;
  const payload = {
    active: true,
    actor: meta.actor || 'Owner',
    email: meta.email || '',
    unlockedAt: new Date().toISOString(),
  };
  try {
    sessionStorage.setItem(OWNER_SESSION_KEY, JSON.stringify(payload));
  } catch (_) {}
  return payload;
}

export function clearDeveloperSession() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(OWNER_SESSION_KEY);
  } catch (_) {}
}

export function isModuleLicensed(devConfig, moduleKey) {
  if (!devConfig?.enabled_modules) return moduleKey !== 'profile_edit';
  if (typeof devConfig.enabled_modules[moduleKey] === 'boolean') {
    return devConfig.enabled_modules[moduleKey];
  }
  // Keep profile_edit safely OFF unless explicitly enabled
  return moduleKey !== 'profile_edit';
}

export function getEffectiveLicenseStatus(devConfig) {
  const raw = String(devConfig?.license_status || 'active').toLowerCase();
  if (raw === 'pending_activation') return 'pending_activation';
  if (raw === 'suspended') return 'suspended';
  if (raw === 'read_only') return 'read_only';
  if (devConfig?.license_expiry) {
    const exp = new Date(`${devConfig.license_expiry}T23:59:59`);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
      return 'read_only';
    }
  }
  return 'active';
}

export function isSchemaMissingError(err, tableName = 'developer_controls') {
  const msg = String(err?.message || '').toLowerCase();
  return (
    err?.code === '42P01' ||
    err?.code === 'PGRST205' ||
    (msg.includes(tableName) && (msg.includes('does not exist') || msg.includes('schema cache')))
  );
}

export async function loadDeveloperControls() {
  let cached = null;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(DEVELOPER_LOCAL_CACHE_KEY);
      if (raw) cached = normalizeDeveloperControls(JSON.parse(raw));
    } catch (_) {}
  }

  if (!isSupabaseConfigured) {
    return { config: cached || normalizeDeveloperControls(null), schemaReady: false, offline: true };
  }

  try {
    const { data, error } = await masterSupabase
      .from('developer_controls')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      if (isSchemaMissingError(error, 'developer_controls')) {
        return { config: cached || normalizeDeveloperControls(null), schemaReady: false, error: null };
      }
      return { config: cached || normalizeDeveloperControls(null), schemaReady: true, error };
    }

    const normalized = normalizeDeveloperControls(data);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(DEVELOPER_LOCAL_CACHE_KEY, JSON.stringify(normalized));
      } catch (_) {}
    }
    return { config: normalized, schemaReady: true, error: null };
  } catch (err) {
    return { config: cached || normalizeDeveloperControls(null), schemaReady: false, error: err };
  }
}

export async function saveDeveloperControls(nextConfig) {
  const normalized = normalizeDeveloperControls({
    ...nextConfig,
    id: 1,
    license_expiry: nextConfig?.license_expiry ? nextConfig.license_expiry : null,
    updated_at: new Date().toISOString(),
  });

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DEVELOPER_LOCAL_CACHE_KEY, JSON.stringify(normalized));
    } catch (_) {}
  }

  if (!isSupabaseConfigured) {
    return { config: normalized, savedToDb: false, schemaReady: false, error: null };
  }

  let payload = {
    id: 1,
    client_code: normalized.client_code || 'IMS-SCH-001',
    software_name: normalized.software_name || 'i MS School ERP',
    software_logo_url: normalized.software_logo_url || '',
    software_tagline: normalized.software_tagline || 'Cloud School Management Platform',
    license_plan: normalized.license_plan || 'Pro',
    license_status: normalized.license_status || 'active',
    license_expiry: normalized.license_expiry || null,
    license_note: normalized.license_note || '',
    maintenance_mode: Boolean(normalized.maintenance_mode),
    maintenance_message: normalized.maintenance_message || '',
    dev_owner_id: String(normalized.dev_owner_id || 'OWNER').trim().toUpperCase(),
    dev_owner_email: normalized.dev_owner_email || '',
    dev_passkey_hash: normalized.dev_passkey_hash || '',
    dev_support_name: normalized.dev_support_name || 'Software Provider',
    dev_support_phone: normalized.dev_support_phone || '',
    dev_support_email: normalized.dev_support_email || '',
    enabled_modules: normalized.enabled_modules,
    registered_schools: normalized.registered_schools || [],
    last_backup_at: normalized.last_backup_at || null,
    last_backup_summary: normalized.last_backup_summary || null,
    updated_at: normalized.updated_at,
  };

  let { error } = await masterSupabase.from('developer_controls').upsert(payload, { onConflict: 'id' });
  // Non-destructive fallback if v5.5/v6.0 branding or ID columns aren't migrated yet
  const optCols = ['software_name', 'software_logo_url', 'software_tagline', 'dev_owner_id'];
  for (const col of optCols) {
    if (error && String(error.message || '').toLowerCase().includes(col)) {
      const nextP = { ...payload };
      delete nextP[col];
      payload = nextP;
      const retry = await masterSupabase.from('developer_controls').upsert(payload, { onConflict: 'id' });
      error = retry.error;
    }
  }

  if (error) {
    if (isSchemaMissingError(error, 'developer_controls')) {
      return { config: normalized, savedToDb: false, schemaReady: false, error };
    }
    return { config: normalized, savedToDb: false, schemaReady: true, error };
  }
  return { config: normalized, savedToDb: true, schemaReady: true, error: null };
}

// =========================================================================
// SaaS License Keys, Temp Password Generator & Auth Provisioning Helpers
// =========================================================================

function randomSegment(len = 4) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint8Array(len);
    window.crypto.getRandomValues(arr);
    for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
    return out;
  }
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function generateClientCode(year = new Date().getFullYear()) {
  return `IMS-${year}-${randomSegment(4)}`;
}

export function generateLicenseKey(plan = 'Pro') {
  const prefix = String(plan || 'PRO')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(3, 'X');
  return `IMS-${prefix}-${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}`;
}

export function generateTempPassword() {
  const year = new Date().getFullYear();
  return `Sch@${year}#${randomSegment(4)}`;
}

export function addDaysIso(days = 365, baseDate = null) {
  const d = baseDate ? new Date(`${baseDate}T00:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

export function buildHandoverMessage({
  license,
  origin = '',
  softwareName = 'i MS School ERP',
  supportName = 'Software Provider',
  supportPhone = '',
  supportEmail = '',
}) {
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : '');
  const code = encodeURIComponent(license.client_code || '');
  const prefix = normalizeSchoolPrefix(license.school_prefix || deriveSchoolPrefix(license.school_name));
  const adminId = String(license.admin_login_id || generateAdminLoginId(prefix)).toUpperCase();
  const yy = String(new Date().getFullYear()).slice(-2);
  const activateUrl = `${base}/activate?key=${encodeURIComponent(license.license_key || '')}`;
  const loginUrl = `${base}/login?school=${code}`;
  return [
    `*${license.school_name} — ${softwareName} Activation Details*`,
    ``,
    `Welcome! Your isolated school portal is ready (NO email login required!):`,
    `• School Prefix (3 Letters): ${prefix}`,
    `• School Code: ${license.client_code}`,
    `• Admin Login ID: ${adminId}`,
    `• License Key: ${license.license_key}`,
    `• Plan: ${license.plan} (Valid Until: ${license.expiry_date || 'Perpetual'})`,
    `• Student IDs start with: ${prefix}${yy}0001 (never mixes with other schools!)`,
    `• Teacher IDs start with: ${prefix}T${yy}001`,
    ``,
    `*How to Activate & Set Your Admin Password (1 minute):*`,
    `1. Open Activation Link: ${activateUrl}`,
    `2. Verify your school details & create your private Admin Password.`,
    `3. Sign in anytime with just ID & Password: ${loginUrl}`,
    ``,
    `Support: ${supportName}${supportPhone ? ` · ${supportPhone}` : ''}${supportEmail ? ` · ${supportEmail}` : ''}`,
  ].join('\n');
}

export function buildCredentialsMessage({
  schoolName = 'Your School',
  clientCode = '',
  schoolPrefix = '',
  adminLoginId = '',
  adminEmail = '',
  tempPassword = '',
  origin = '',
  softwareName = 'i MS School ERP',
  supportName = 'Software Provider',
  supportPhone = '',
}) {
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : '');
  const prefix = normalizeSchoolPrefix(schoolPrefix || deriveSchoolPrefix(schoolName));
  const loginId = String(adminLoginId || adminEmail || generateAdminLoginId(prefix)).trim().toUpperCase();
  const loginUrl = clientCode
    ? `${base}/login?school=${encodeURIComponent(clientCode)}`
    : `${base}/login`;
  return [
    `*${schoolName} — ${softwareName} Admin Login ID & Password*`,
    ``,
    `• School Code: ${clientCode || prefix}`,
    `• 3-Letter Prefix: ${prefix}`,
    `• Admin Login ID: ${loginId}`,
    `• Temporary Password: ${tempPassword}`,
    `• Direct Login Link: ${loginUrl}`,
    ``,
    `Security Tip: Sign in using just your Login ID & Password, then change your password from the sidebar.`,
    `Support: ${supportName}${supportPhone ? ` · ${supportPhone}` : ''}`,
  ].join('\n');
}

/**
 * Tests a separate client school Supabase project's public URL + anon key.
 * Rejects service_role keys and confirms school_settings table exists.
 */
export async function testSchoolSupabaseConnection(rawUrl, rawAnonKey) {
  const url = normalizeSupabaseUrl(rawUrl);
  const anonKey = String(rawAnonKey || '').trim();
  if (!url || !url.startsWith('https://')) {
    return { ok: false, message: 'Enter a valid Supabase Project URL starting with https://' };
  }
  if (!anonKey) {
    return { ok: false, message: 'Enter the public anon key for this school project.' };
  }
  if (isServiceRoleKey(anonKey)) {
    return {
      ok: false,
      message: 'BLOCKED: That looks like a service_role / secret key! Paste ONLY the public anon key.',
    };
  }
  try {
    const res = await fetch(`${url}/rest/v1/school_settings?select=id&limit=1`, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    });
    if (res.ok) {
      return { ok: true, message: 'Connected! Database schema (school_settings) is ready.' };
    }
    const text = await res.text().catch(() => '');
    if (res.status === 404 || text.toLowerCase().includes('school_settings')) {
      return {
        ok: false,
        message: 'Connected, but tables are missing. Run supabase_NEW_SCHOOL_FULL_SETUP.sql in this project first.',
      };
    }
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: 'Unauthorized (HTTP ' + res.status + '). Check the public anon key.' };
    }
    return { ok: false, message: `Connection failed (HTTP ${res.status}).` };
  } catch (err) {
    return { ok: false, message: err?.message || 'Could not reach Supabase URL.' };
  }
}

/**
 * Provisions a real Supabase Auth user for a School Admin inside THAT school's
 * own Supabase project (targetDb) WITHOUT touching any browser auth session.
 * Never exposes service_role keys and never stores plaintext passwords in DB.
 */
export async function provisionSchoolAdminAuth(email, password, targetDb = null) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(password || '').trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { status: 'error', message: 'Please enter a valid Admin Email address.' };
  }
  if (cleanPass.length < 6) {
    return { status: 'error', message: 'Password must be at least 6 characters.' };
  }

  const activeConn = getActiveSchoolConnection();
  const customUrl = normalizeSupabaseUrl(
    targetDb?.supabaseUrl || targetDb?.supabase_url || (activeConn?.has_custom_db ? activeConn.supabase_url : '')
  );
  const customKey = String(
    targetDb?.supabaseAnonKey || targetDb?.supabase_anon_key || (activeConn?.has_custom_db ? activeConn.supabase_anon_key : '')
  ).trim();

  if (customKey && isServiceRoleKey(customKey)) {
    return {
      status: 'error',
      message: 'BLOCKED: service_role key cannot be used in browser provisioning.',
    };
  }

  const supabaseUrl = customUrl || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const supabaseAnonKey = customKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

  if ((!customUrl && !isSupabaseConfigured) || !supabaseUrl || !supabaseAnonKey) {
    return {
      status: 'offline',
      message: 'Preview mode (Supabase env not configured). On your live deployment, this creates a real Supabase Auth Admin login.',
    };
  }

  try {
    const isolated = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const schoolCode = String(targetDb?.clientCode || targetDb?.client_code || activeConn?.client_code || '').trim().toUpperCase();
    const redirectOrigin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : '';
    const emailRedirectTo = redirectOrigin
      ? `${redirectOrigin}/login${schoolCode ? `?school=${encodeURIComponent(schoolCode)}` : ''}`
      : undefined;

    const { data, error } = await isolated.auth.signUp({
      email: cleanEmail,
      password: cleanPass,
      ...(emailRedirectTo ? { options: { emailRedirectTo } } : {}),
    });

    if (error) {
      const msg = String(error.message || '').toLowerCase();
      if (msg.includes('already registered') || msg.includes('already exists') || msg.includes('user already')) {
        return {
          status: 'exists',
          message: 'An Admin login with this email already exists in this school\'s Supabase Auth. Use that existing password on /login.',
        };
      }
      return { status: 'error', message: error.message || 'Could not create Admin account.' };
    }

    // Supabase returns empty identities array when email already exists and confirm-email is enabled
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        status: 'exists',
        message: 'An Admin login with this email already exists in this school\'s Supabase Auth. Use that existing password on /login.',
      };
    }

    const dbLabel = customUrl ? 'dedicated school database' : 'Supabase Auth';
    if (data?.session) {
      return {
        status: 'ready',
        email: cleanEmail,
        message: `School Admin account created in ${dbLabel} and ready to log in immediately!`,
      };
    }

    return {
      status: 'confirm_needed',
      email: cleanEmail,
      message:
        `Account created in ${dbLabel}! Ask the school to click the verification link in their email (or open that project's Authentication → Users → Confirm User).`,
    };
  } catch (err) {
    return { status: 'error', message: err?.message || 'Auth provisioning failed.' };
  }
}

function readLocalLicenses() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LICENSES_LOCAL_CACHE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeLocalLicenses(list) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LICENSES_LOCAL_CACHE_KEY, JSON.stringify(list));
  } catch (_) {}
}

export async function loadSchoolLicenses() {
  const local = readLocalLicenses();
  if (!isSupabaseConfigured) {
    return { licenses: local, licensesTableReady: false };
  }
  try {
    const { data, error } = await masterSupabase
      .from('school_licenses')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      if (isSchemaMissingError(error, 'school_licenses')) {
        return { licenses: local, licensesTableReady: false };
      }
      return { licenses: local, licensesTableReady: true, error };
    }
    const list = data || [];
    writeLocalLicenses(list);
    return { licenses: list, licensesTableReady: true };
  } catch (_) {
    return { licenses: local, licensesTableReady: false };
  }
}

export async function upsertSchoolLicense(licenseDraft) {
  const cleanUrl = normalizeSupabaseUrl(licenseDraft.supabase_url || '');
  const cleanKey = String(licenseDraft.supabase_anon_key || '').trim();
  if (cleanKey && isServiceRoleKey(cleanKey)) {
    throw new Error('SECURITY BLOCK: Paste ONLY the public anon key, NEVER a service_role key.');
  }

  const nowIso = new Date().toISOString();
  const schoolPrefix = normalizeSchoolPrefix(
    licenseDraft.school_prefix ||
    extractPrefixFromId(licenseDraft.client_code) ||
    deriveSchoolPrefix(licenseDraft.school_name)
  );
  const adminLoginId = String(
    licenseDraft.admin_login_id || generateAdminLoginId(schoolPrefix)
  ).trim().toUpperCase();

  const normalized = {
    client_code: String(licenseDraft.client_code || generateSchoolCode(schoolPrefix)).trim().toUpperCase(),
    school_prefix: schoolPrefix,
    admin_login_id: adminLoginId,
    ...(licenseDraft.admin_password_hash !== undefined ? { admin_password_hash: licenseDraft.admin_password_hash || '' } : {}),
    license_key: String(licenseDraft.license_key || generateLicenseKey(licenseDraft.plan)).trim().toUpperCase(),
    school_name: String(licenseDraft.school_name || '').trim(),
    logo_url: String(licenseDraft.logo_url || '').trim(),
    cover_url: String(licenseDraft.cover_url || '').trim(),
    estd_year: String(licenseDraft.estd_year || '').trim(),
    principal_name: String(licenseDraft.principal_name || '').trim(),
    address: String(licenseDraft.address || '').trim(),
    city: String(licenseDraft.city || '').trim(),
    reg_no: String(licenseDraft.reg_no || '').trim(),
    board: String(licenseDraft.board || '').trim(),
    medium: String(licenseDraft.medium || '').trim(),
    upi_id: String(licenseDraft.upi_id || '').trim(),
    contact_name: String(licenseDraft.contact_name || licenseDraft.principal_name || '').trim(),
    contact_phone: String(licenseDraft.contact_phone || '').trim(),
    alternate_phone: String(licenseDraft.alternate_phone || '').trim(),
    contact_email: String(licenseDraft.contact_email || '').trim(),
    website: String(licenseDraft.website || '').trim(),
    admin_email: String(licenseDraft.admin_email || '').trim().toLowerCase(),
    plan: licenseDraft.plan || 'Pro',
    price: Number(licenseDraft.price || 0),
    status: licenseDraft.status || 'pending_activation',
    expiry_date: licenseDraft.expiry_date || null,
    enabled_modules: licenseDraft.enabled_modules || { ...DEFAULT_ENABLED_MODULES },
    activated_at: licenseDraft.activated_at || null,
    activated_domain: licenseDraft.activated_domain || '',
    activation_count: Number(licenseDraft.activation_count || 0),
    supabase_url: cleanUrl,
    supabase_anon_key: cleanKey,
    db_quota_mb: Math.max(50, Number(licenseDraft.db_quota_mb || 500)),
    ...(licenseDraft.template_settings ? { template_settings: licenseDraft.template_settings } : {}),
    notes: String(licenseDraft.notes || '').trim(),
    updated_at: nowIso,
  };

  const existingLocal = readLocalLicenses();
  const localId = licenseDraft.id || `lic_${Date.now()}`;
  const localRecord = { ...normalized, id: localId, created_at: licenseDraft.created_at || nowIso };
  const idx = existingLocal.findIndex((x) => String(x.id) === String(localId) || x.license_key === normalized.license_key);
  if (idx >= 0) existingLocal[idx] = { ...existingLocal[idx], ...localRecord };
  else existingLocal.unshift(localRecord);
  writeLocalLicenses(existingLocal);

  if (!isSupabaseConfigured) {
    return { license: localRecord, savedToDb: false, licensesTableReady: false };
  }

  try {
    let dbPayload = { ...normalized };
    if (licenseDraft.id && typeof licenseDraft.id === 'number') {
      dbPayload.id = licenseDraft.id;
    }
    let { data, error } = await masterSupabase
      .from('school_licenses')
      .upsert(dbPayload, { onConflict: 'license_key' })
      .select()
      .maybeSingle();

    // Safe non-destructive fallback if v5.5/v5.6/v5.7/v6.0/v6.1 extra columns aren't migrated yet
    const optCols = [
      'logo_url', 'cover_url', 'estd_year', 'principal_name',
      'address', 'alternate_phone', 'website', 'admin_email',
      'supabase_url', 'supabase_anon_key', 'template_settings',
      'school_prefix', 'admin_login_id', 'admin_password_hash', 'db_quota_mb',
    ];
    for (const col of optCols) {
      if (error && String(error.message || '').toLowerCase().includes(col)) {
        const nextP = { ...dbPayload };
        delete nextP[col];
        dbPayload = nextP;
        const retry = await masterSupabase
          .from('school_licenses')
          .upsert(dbPayload, { onConflict: 'license_key' })
          .select()
          .maybeSingle();
        data = retry.data;
        error = retry.error;
      }
    }

    if (error) {
      if (isSchemaMissingError(error, 'school_licenses')) {
        return { license: localRecord, savedToDb: false, licensesTableReady: false, error };
      }
      return { license: localRecord, savedToDb: false, licensesTableReady: true, error };
    }
    const saved = data ? { ...localRecord, ...data } : localRecord;
    const synced = existingLocal.map((x) => (x.license_key === saved.license_key ? saved : x));
    writeLocalLicenses(synced);
    return { license: saved, savedToDb: true, licensesTableReady: true };
  } catch (err) {
    return { license: localRecord, savedToDb: false, licensesTableReady: false, error: err };
  }
}

export async function removeSchoolLicense(license) {
  const filtered = readLocalLicenses().filter(
    (x) => String(x.id) !== String(license.id) && x.license_key !== license.license_key
  );
  writeLocalLicenses(filtered);

  if (!isSupabaseConfigured || !license.license_key) {
    return { removed: true };
  }
  try {
    await masterSupabase.from('school_licenses').delete().eq('license_key', license.license_key);
  } catch (_) {}
  return { removed: true };
}

export async function lookupLicenseByKey(rawKey) {
  const key = String(rawKey || '').trim().toUpperCase();
  if (!key) return { found: false, error: 'Please enter a valid License Key.' };

  if (isSupabaseConfigured) {
    try {
      const { data, error } = await masterSupabase
        .from('school_licenses')
        .select('*')
        .eq('license_key', key)
        .maybeSingle();
      if (!error && data) {
        return { found: true, license: data, source: 'supabase' };
      }
    } catch (_) {}
  }

  const localHit = readLocalLicenses().find((x) => String(x.license_key || '').toUpperCase() === key);
  if (localHit) {
    return { found: true, license: localHit, source: 'local' };
  }

  return { found: false, error: 'License Key not found. Please check the key shared by your software provider.' };
}

/**
 * Resolves a School Code (client_code) from the Master DB directory so a single
 * website can route the user directly to that school's dedicated Supabase project.
 * NOTE: Caller should NOT display school name/logo on /login before authentication.
 */
export async function resolveSchoolByCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { found: false, error: 'Please enter your School Code.' };

  let lic = null;
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await masterSupabase
        .from('school_licenses')
        .select('*')
        .eq('client_code', code)
        .maybeSingle();
      if (!error && data) lic = data;
    } catch (_) {}
  }

  if (!lic) {
    lic = readLocalLicenses().find((x) => String(x.client_code || '').trim().toUpperCase() === code) || null;
  }

  if (!lic) {
    return {
      found: false,
      error: 'School Code not found. Please double-check the code provided by your software provider.',
    };
  }

  const hasCustomDb = Boolean(
    lic.supabase_url &&
    lic.supabase_anon_key &&
    !isServiceRoleKey(lic.supabase_anon_key)
  );

  return {
    found: true,
    license: lic,
    client_code: lic.client_code,
    hasCustomDb,
    status: lic.status,
  };
}

/**
 * Resolves a school record from ANY ID or Code (Instagram-style smart login routing):
 * - 3-letter prefix (e.g. "DPS" from "DPS260001", "DPST26001", "DPS-ADM-01")
 * - Full client_code (e.g. "DPS-SCH-2601" or legacy "IMS-2026-AB12")
 * - Exact admin_login_id (e.g. "DPS-ADM-01")
 */
export async function resolveSchoolByIdentifier(rawIdOrCode) {
  const input = String(rawIdOrCode || '').trim().toUpperCase();
  if (!input) return { found: false, error: 'Please enter your Login ID.' };

  const prefix = extractPrefixFromId(input);
  let all = [];
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await masterSupabase.from('school_licenses').select('*');
      if (!error && Array.isArray(data)) all = data;
    } catch (_) {}
  }
  const local = readLocalLicenses();
  if (all.length === 0) all = local;
  else {
    // Merge any unsynced local drafts safely
    const seen = new Set(all.map((x) => x.client_code));
    local.forEach((x) => { if (!seen.has(x.client_code)) all.push(x); });
  }

  let match =
    all.find((l) => String(l.admin_login_id || '').trim().toUpperCase() === input) ||
    all.find((l) => String(l.client_code || '').trim().toUpperCase() === input) ||
    (prefix ? all.find((l) => normalizeSchoolPrefix(l.school_prefix || extractPrefixFromId(l.client_code) || deriveSchoolPrefix(l.school_name)) === prefix) : null) ||
    null;

  if (!match && prefix.length === 3) {
    // Also check if school_name derives to the prefix
    match = all.find((l) => deriveSchoolPrefix(l.school_name) === prefix) || null;
  }

  if (!match) {
    return {
      found: false,
      prefix,
      error: prefix
        ? `No school found matching prefix "${prefix}". Please check your ID.`
        : 'Could not identify school from this ID. Enter a valid School-prefixed ID (e.g. DPS260001 or DPS-ADM-01).',
    };
  }

  const hasCustomDb = Boolean(
    match.supabase_url &&
    match.supabase_anon_key &&
    !isServiceRoleKey(match.supabase_anon_key)
  );
  const resolvedPrefix = normalizeSchoolPrefix(
    match.school_prefix || extractPrefixFromId(match.client_code) || deriveSchoolPrefix(match.school_name)
  );
  return {
    found: true,
    license: match,
    client_code: match.client_code,
    school_prefix: resolvedPrefix,
    admin_login_id: String(match.admin_login_id || generateAdminLoginId(resolvedPrefix)).toUpperCase(),
    hasCustomDb,
    status: match.status,
  };
}

/**
 * Sets or resets a School Admin's ID-based password (salted SHA-256 hash — NO email needed!).
 * Eliminates Supabase Auth email verification / localhost:3000 errors completely.
 */
export async function provisionSchoolAdminIdCredentials({ license, adminLoginId = '', password = '' }) {
  const cleanPass = String(password || '').trim();
  if (!license || !license.license_key) {
    return { status: 'error', message: 'Invalid school license record.' };
  }
  if (cleanPass.length < 6) {
    return { status: 'error', message: 'Admin Password must be at least 6 characters.' };
  }
  const pfx = normalizeSchoolPrefix(
    license.school_prefix || extractPrefixFromId(license.client_code) || deriveSchoolPrefix(license.school_name)
  );
  const finalLoginId = String(adminLoginId || license.admin_login_id || generateAdminLoginId(pfx))
    .trim()
    .toUpperCase();
  const hash = await hashCredential(cleanPass);

  const saved = await upsertSchoolLicense({
    ...license,
    school_prefix: pfx,
    admin_login_id: finalLoginId,
    admin_password_hash: hash,
  });

  return {
    status: 'ready',
    adminLoginId: finalLoginId,
    schoolPrefix: pfx,
    savedToDb: Boolean(saved?.savedToDb),
    message: saved?.savedToDb
      ? `Admin ID "${finalLoginId}" & password saved securely (no email verification needed)!`
      : `Admin ID "${finalLoginId}" saved locally (run supabase_v6.0_id_login_isolation.sql in Master DB for cloud sync).`,
  };
}

/**
 * Updates a School Admin's ID-based password from inside the School Dashboard.
 */
export async function updateSchoolAdminPassword({ clientCode, loginId, newPassword }) {
  const cleanPass = String(newPassword || '').trim();
  if (cleanPass.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const resolved = await resolveSchoolByIdentifier(clientCode || loginId);
  if (!resolved.found || !resolved.license) {
    throw new Error('School record not found.');
  }
  const hash = await hashCredential(cleanPass);
  return upsertSchoolLicense({
    ...resolved.license,
    admin_login_id: resolved.admin_login_id,
    admin_password_hash: hash,
  });
}

/**
 * Loads global Owner settings (brand, support, maintenance) from Master DB
 * and overlays the currently connected school's own license/modules/prefix if active.
 */
export async function loadEffectiveSchoolConfig() {
  const devRes = await loadDeveloperControls();
  const baseCfg = devRes.config || normalizeDeveloperControls(null);
  const conn = getActiveSchoolConnection();

  if (!conn?.client_code) {
    return { ...devRes, config: baseCfg };
  }

  const resolved = await resolveSchoolByCode(conn.client_code);
  if (!resolved.found || !resolved.license) {
    return { ...devRes, config: baseCfg };
  }

  const lic = resolved.license;
  const schoolPrefix = normalizeSchoolPrefix(
    lic.school_prefix || extractPrefixFromId(lic.client_code) || deriveSchoolPrefix(lic.school_name)
  );
  const mergedModules = { ...DEFAULT_ENABLED_MODULES };
  if (lic.enabled_modules && typeof lic.enabled_modules === 'object') {
    DEVELOPER_MODULE_CATALOG.forEach(({ key }) => {
      if (typeof lic.enabled_modules[key] === 'boolean') {
        mergedModules[key] = lic.enabled_modules[key];
      }
    });
  }

  return {
    ...devRes,
    config: {
      ...baseCfg,
      client_code: lic.client_code,
      school_prefix: schoolPrefix,
      admin_login_id: String(lic.admin_login_id || generateAdminLoginId(schoolPrefix)).toUpperCase(),
      license_plan: lic.plan || baseCfg.license_plan,
      license_status: lic.status || baseCfg.license_status,
      license_expiry: lic.expiry_date || '',
      enabled_modules: mergedModules,
      ...(lic.template_settings ? { template_settings: lic.template_settings } : {}),
    },
  };
}

/**
 * Safe non-destructive software activation for a school.
 * Merges ALL registered school details (logo, cover, address, board, contacts, UPI)
 * into that school's own Supabase project without deleting any existing data!
 */
export async function activateSchoolLicense({ license, principalName = '', phone = '', email = '', adminEmail = '' }) {
  if (!license || !license.license_key) {
    throw new Error('Invalid license record.');
  }
  if (String(license.status || '').toLowerCase() === 'suspended') {
    throw new Error('This license is currently suspended. Please contact the software provider.');
  }
  if (license.expiry_date) {
    const exp = new Date(`${license.expiry_date}T23:59:59`);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
      throw new Error(`This license expired on ${license.expiry_date}. Please contact the provider to renew.`);
    }
  }

  const nowIso = new Date().toISOString();
  const domain = typeof window !== 'undefined' ? window.location.origin : '';

  const updatedLicense = {
    ...license,
    status: 'active',
    activated_at: license.activated_at || nowIso,
    activated_domain: license.activated_domain || domain,
    activation_count: Number(license.activation_count || 0) + 1,
    principal_name: license.principal_name || principalName.trim(),
    contact_name: license.contact_name || principalName.trim(),
    contact_phone: license.contact_phone || phone.trim(),
    contact_email: license.contact_email || email.trim(),
    admin_email: (adminEmail || license.admin_email || '').trim().toLowerCase(),
  };
  const hasCustomDb = Boolean(
    updatedLicense.supabase_url &&
    updatedLicense.supabase_anon_key &&
    !isServiceRoleKey(updatedLicense.supabase_anon_key)
  );
  if (!hasCustomDb) {
    throw new Error('Dedicated personal Supabase URL & public anon key are required before activating this school. Main DB stores directory only.');
  }

  await upsertSchoolLicense(updatedLicense);

  // Route this browser directly to the activated school's personal Supabase project!
  if (typeof window !== 'undefined') {
    try {
      setActiveSchoolConnection({
        client_code: updatedLicense.client_code,
        supabase_url: updatedLicense.supabase_url,
        supabase_anon_key: updatedLicense.supabase_anon_key,
      });
    } catch (_) {}
  }

  const targetClient = hasCustomDb
    ? createSchoolClient(updatedLicense.supabase_url, updatedLicense.supabase_anon_key, updatedLicense.client_code)
    : masterSupabase;

  if (targetClient && (hasCustomDb || isSupabaseConfigured)) {
    try {
      const { data: existing } = await targetClient
        .from('school_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      const fullAddress = updatedLicense.address || updatedLicense.city || existing?.address || '';
      const merged = {
        id: 1,
        ...(existing || {}),
        school_name: updatedLicense.school_name || existing?.school_name || '',
        logo_url: updatedLicense.logo_url || existing?.logo_url || '',
        cover_url: updatedLicense.cover_url || existing?.cover_url || '',
        estd_year: updatedLicense.estd_year || existing?.estd_year || '',
        reg_no: updatedLicense.reg_no || existing?.reg_no || '',
        board: updatedLicense.board || existing?.board || '',
        medium: updatedLicense.medium || existing?.medium || '',
        upi_id: updatedLicense.upi_id || existing?.upi_id || '',
        principal_name: updatedLicense.principal_name || existing?.principal_name || principalName.trim() || updatedLicense.contact_name || '',
        phone: updatedLicense.contact_phone || existing?.phone || phone.trim() || '',
        alternate_phone: updatedLicense.alternate_phone || existing?.alternate_phone || '',
        email: updatedLicense.contact_email || existing?.email || email.trim() || '',
        website: updatedLicense.website || existing?.website || '',
        address: fullAddress,
        client_code: updatedLicense.client_code,
      };

      let payload = merged;
      let { error } = await targetClient.from('school_settings').upsert(payload, { onConflict: 'id' });
      for (const col of ['client_code', 'upi_id']) {
        if (error && String(error.message || '').toLowerCase().includes(col)) {
          const nextP = { ...payload };
          delete nextP[col];
          payload = nextP;
          const retry = await targetClient.from('school_settings').upsert(payload, { onConflict: 'id' });
          error = retry.error;
        }
      }
      if (!error && typeof window !== 'undefined') {
        try {
          localStorage.setItem('school_brand_cache', JSON.stringify(payload));
        } catch (_) {}
      }
    } catch (_) {}
  }

  await logDeveloperAudit(
    'LICENSE_ACTIVATED',
    `School "${updatedLicense.school_name}" activated with key ${updatedLicense.license_key} (${updatedLicense.plan})${hasCustomDb ? ' [Dedicated DB]' : ''}`,
    updatedLicense.contact_name || 'School Onboarding',
    { client_code: updatedLicense.client_code, domain, admin_email: updatedLicense.admin_email, has_custom_db: hasCustomDb }
  );

  return updatedLicense;
}

export async function logDeveloperAudit(action, summary, actor = 'Owner', meta = {}) {
  const entry = {
    id: `local_${Date.now()}`,
    action,
    actor,
    summary,
    meta,
    created_at: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      const prev = JSON.parse(localStorage.getItem(DEVELOPER_AUDIT_CACHE_KEY) || '[]');
      const next = [entry, ...prev].slice(0, 80);
      localStorage.setItem(DEVELOPER_AUDIT_CACHE_KEY, JSON.stringify(next));
    } catch (_) {}
  }

  if (!isSupabaseConfigured) return entry;
  try {
    await masterSupabase.from('developer_audit_logs').insert({ action, actor, summary, meta });
  } catch (_) {}
  return entry;
}

export async function loadDeveloperAuditLogs(limit = 40) {
  let local = [];
  if (typeof window !== 'undefined') {
    try {
      local = JSON.parse(localStorage.getItem(DEVELOPER_AUDIT_CACHE_KEY) || '[]');
    } catch (_) {}
  }
  if (!isSupabaseConfigured) return local.slice(0, limit);
  try {
    const { data, error } = await masterSupabase
      .from('developer_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error || !data) return local.slice(0, limit);
    return data;
  } catch (_) {
    return local.slice(0, limit);
  }
}

export async function fetchDatabaseHealthCounts(targetClient = null) {
  const counts = {};
  const db = targetClient || supabase;
  if (!targetClient && !isSupabaseConfigured) return counts;
  await Promise.all(
    BACKUP_TABLES.map(async (tbl) => {
      try {
        const { count, error } = await db
          .from(tbl.name)
          .select(tbl.pk, { count: 'exact', head: true });
        counts[tbl.name] = error ? null : (count ?? 0);
      } catch (_) {
        counts[tbl.name] = null;
      }
    })
  );
  return counts;
}

export async function exportFullBackupJson({ schoolName = 'i-MS-School', actor = 'Owner', devConfig = null, targetClient = null } = {}) {
  const db = targetClient || supabase;
  const exportedTables = {};
  const summaryCounts = {};
  const missingTables = [];

  for (const tbl of BACKUP_TABLES) {
    try {
      const { data, error } = await db.from(tbl.name).select('*');
      if (error) {
        missingTables.push(tbl.name);
        exportedTables[tbl.name] = [];
        summaryCounts[tbl.name] = 0;
      } else {
        exportedTables[tbl.name] = data || [];
        summaryCounts[tbl.name] = (data || []).length;
      }
    } catch (_) {
      missingTables.push(tbl.name);
      exportedTables[tbl.name] = [];
      summaryCounts[tbl.name] = 0;
    }
  }

  const totalRecords = Object.values(summaryCounts).reduce((a, b) => a + b, 0);
  const nowIso = new Date().toISOString();
  const payload = {
    format: 'ims-erp-backup-v1',
    app_version: '5.6.0',
    exported_at: nowIso,
    school_name: schoolName,
    client_code: devConfig?.client_code || 'IMS-SCH-001',
    total_records: totalRecords,
    counts: summaryCounts,
    missing_tables: missingTables,
    tables: exportedTables,
  };

  const safeSlug = String(schoolName || 'ims-school')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40) || 'ims-school';
  const dateStamp = nowIso.slice(0, 10);
  const filename = `${safeSlug}-backup-${dateStamp}.json`;

  if (typeof window !== 'undefined') {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (devConfig) {
    await saveDeveloperControls({
      ...devConfig,
      last_backup_at: nowIso,
      last_backup_summary: { total_records: totalRecords, counts: summaryCounts, filename },
    });
  }

  await logDeveloperAudit(
    'BACKUP_EXPORTED',
    `Exported ${totalRecords} records across ${Object.keys(summaryCounts).length} tables (${filename})`,
    actor,
    { total_records: totalRecords, filename }
  );

  return { filename, totalRecords, counts: summaryCounts, missingTables, exportedAt: nowIso };
}

export async function restoreBackupSafeUpsert(backupJson, actor = 'Owner', targetClient = null) {
  if (!backupJson || backupJson.format !== 'ims-erp-backup-v1' || !backupJson.tables) {
    throw new Error('Invalid backup file format. Please select an i MS ERP backup (.json).');
  }

  const db = targetClient || supabase;
  const results = {};
  const errors = [];

  for (const tableName of RESTORE_ORDER) {
    const tblDef = BACKUP_TABLES.find((t) => t.name === tableName);
    if (!tblDef) continue;
    const rows = backupJson.tables[tableName];
    if (!Array.isArray(rows) || rows.length === 0) {
      results[tableName] = 0;
      continue;
    }

    let restoredCount = 0;
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100);
      const { error } = await db
        .from(tableName)
        .upsert(chunk, { onConflict: tblDef.pk });
      if (error) {
        errors.push(`${tableName}: ${error.message}`);
        break;
      }
      restoredCount += chunk.length;
    }
    results[tableName] = restoredCount;
  }

  const totalRestored = Object.values(results).reduce((a, b) => a + b, 0);
  await logDeveloperAudit(
    'BACKUP_RESTORED',
    `Safe upsert restore processed ${totalRestored} rows${errors.length ? ` (${errors.length} warnings)` : ''}`,
    actor,
    { results, errors }
  );

  return { totalRestored, results, errors };
}

// =========================================================================
// v6.1 Personal Database Enforcement & Storage Usage Monitor Helpers
// =========================================================================

export const DEFAULT_DB_QUOTA_MB = 500; // Supabase Free Tier Postgres DB limit
export const DEFAULT_FILE_QUOTA_MB = 1024; // Supabase Free Tier Storage Bucket limit

const ESTIMATED_BYTES_PER_ROW = {
  school_settings: 1800,
  class_configs: 1200,
  students: 1100,
  staff: 750,
  erp_transactions: 450,
  attendance: 220,
  attendance_day_types: 180,
  marksheets: 950,
  notices: 700,
  upi_payments: 32000, // often includes compressed screenshot data URL if stored inline
  school_expenses: 420,
  staff_payroll: 380,
  homework: 650,
  timetables: 300,
  calendar_events: 350,
  visitor_logs: 420,
  library_books: 380,
  library_issues: 340,
  school_licenses: 1400,
  developer_audit_logs: 500,
};

export const STORAGE_STATS_SQL_SNIPPET = `-- Run once on each School's personal Supabase DB for EXACT MB usage
CREATE OR REPLACE FUNCTION public.get_db_storage_stats()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total_bytes BIGINT := 0; v_public_bytes BIGINT := 0; v_storage_bytes BIGINT := 0; v_tables JSONB := '[]'::jsonb;
BEGIN
  SELECT pg_database_size(current_database()) INTO v_total_bytes;
  SELECT COALESCE(SUM(pg_total_relation_size(c.oid)), 0) INTO v_public_bytes FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r';
  SELECT COALESCE(jsonb_agg(t ORDER BY (t->>'bytes')::bigint DESC), '[]'::jsonb) INTO v_tables FROM (
    SELECT jsonb_build_object('table_name', c.relname, 'bytes', pg_total_relation_size(c.oid), 'row_estimate', GREATEST(c.reltuples::bigint, 0)) AS t
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r'
  ) sub;
  BEGIN
    SELECT COALESCE(SUM((metadata->>'size')::bigint), 0) INTO v_storage_bytes FROM storage.objects WHERE metadata ? 'size' AND (metadata->>'size') ~ '^[0-9]+$';
  EXCEPTION WHEN OTHERS THEN v_storage_bytes := 0; END;
  RETURN jsonb_build_object('total_bytes', v_total_bytes, 'public_tables_bytes', v_public_bytes, 'storage_objects_bytes', v_storage_bytes, 'tables', v_tables, 'measured_at', NOW());
END; $$;
GRANT EXECUTE ON FUNCTION public.get_db_storage_stats() TO anon, authenticated;`;

export function hasPersonalDatabase(license) {
  const url = normalizeSupabaseUrl(license?.supabase_url || '');
  const key = String(license?.supabase_anon_key || '').trim();
  return Boolean(url.startsWith('https://') && key && !isServiceRoleKey(key));
}

export function formatBytes(bytes = 0) {
  const b = Math.max(0, Number(bytes) || 0);
  if (b < 1024) return `${Math.round(b)} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export async function fetchSchoolProfileFromPersonalDb(license) {
  if (!hasPersonalDatabase(license)) {
    return { ok: false, error: 'No personal Supabase DB attached to this school.', profile: null };
  }
  const client = createSchoolClient(license.supabase_url, license.supabase_anon_key, license.client_code);
  if (!client) {
    return { ok: false, error: 'Invalid Supabase URL or key (service_role keys are blocked).', profile: null };
  }
  try {
    const { data, error } = await client.from('school_settings').select('*').eq('id', 1).maybeSingle();
    if (error) return { ok: false, error: error.message, profile: null };
    return { ok: true, profile: data || null };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to read school profile.', profile: null };
  }
}

export async function syncSchoolProfileToPersonalDb(license, profileOverride = null) {
  if (!hasPersonalDatabase(license)) {
    return { ok: false, error: 'Personal Supabase URL & public anon key are required.' };
  }
  const client = createSchoolClient(license.supabase_url, license.supabase_anon_key, license.client_code);
  if (!client) {
    return { ok: false, error: 'Blocked: Invalid Supabase credentials or service_role key detected.' };
  }

  const pfx = normalizeSchoolPrefix(
    license.school_prefix || extractPrefixFromId(license.client_code) || deriveSchoolPrefix(license.school_name)
  );
  const src = profileOverride || {};
  let payload = {
    id: 1,
    school_name: String(src.school_name ?? license.school_name ?? '').trim(),
    address: String(src.address ?? license.address ?? license.city ?? '').trim(),
    phone: String(src.phone ?? license.contact_phone ?? '').trim(),
    alternate_phone: String(src.alternate_phone ?? license.alternate_phone ?? '').trim(),
    email: String(src.email ?? license.contact_email ?? '').trim(),
    website: String(src.website ?? license.website ?? '').trim(),
    logo_url: String(src.logo_url ?? license.logo_url ?? '').trim(),
    cover_url: String(src.cover_url ?? license.cover_url ?? '').trim(),
    estd_year: String(src.estd_year ?? license.estd_year ?? '').trim(),
    reg_no: String(src.reg_no ?? license.reg_no ?? '').trim(),
    board: String(src.board ?? license.board ?? '').trim(),
    medium: String(src.medium ?? license.medium ?? '').trim(),
    principal_name: String(src.principal_name ?? license.principal_name ?? license.contact_name ?? '').trim(),
    upi_id: String(src.upi_id ?? license.upi_id ?? '').trim(),
    client_code: String(license.client_code || '').trim().toUpperCase(),
    school_prefix: pfx,
    admin_login_id: String(license.admin_login_id || generateAdminLoginId(pfx)).trim().toUpperCase(),
  };

  try {
    let { error } = await client.from('school_settings').upsert(payload, { onConflict: 'id' });
    const optCols = [
      'school_prefix', 'admin_login_id', 'client_code', 'upi_id', 'cover_url',
      'estd_year', 'principal_name', 'website', 'alternate_phone', 'board', 'medium', 'affiliation_note',
    ];
    for (const col of optCols) {
      if (error && String(error.message || '').toLowerCase().includes(col)) {
        const nextP = { ...payload };
        delete nextP[col];
        payload = nextP;
        const retry = await client.from('school_settings').upsert(payload, { onConflict: 'id' });
        error = retry.error;
      }
    }
    if (error) return { ok: false, error: error.message };
    return { ok: true, profile: payload };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to sync profile to personal DB.' };
  }
}

/**
 * Fetches live database storage usage & free space for a single school's personal Supabase DB.
 * Uses exact pg_database_size() RPC when installed (supabase_v6.1_storage_stats_rpc.sql),
 * otherwise falls back transparently to row-count weighted estimation.
 */
export async function fetchSchoolStorageStats(license) {
  const quotaMb = Math.max(50, Number(license?.db_quota_mb || DEFAULT_DB_QUOTA_MB));
  const quotaBytes = quotaMb * 1024 * 1024;
  const fileQuotaBytes = DEFAULT_FILE_QUOTA_MB * 1024 * 1024;

  if (!hasPersonalDatabase(license)) {
    return {
      ok: false,
      status: 'missing_db',
      source: 'none',
      error: 'No personal Supabase DB attached.',
      quotaMb,
      quotaBytes,
      usedBytes: 0,
      freeBytes: quotaBytes,
      usedPct: 0,
      fileUsedBytes: 0,
      fileQuotaBytes,
      counts: {},
      tables: [],
      totalRows: 0,
    };
  }

  const client = createSchoolClient(license.supabase_url, license.supabase_anon_key, license.client_code);
  if (!client) {
    return {
      ok: false,
      status: 'error',
      source: 'none',
      error: 'Invalid URL or service_role key rejected.',
      quotaMb,
      quotaBytes,
      usedBytes: 0,
      freeBytes: quotaBytes,
      usedPct: 0,
      fileUsedBytes: 0,
      fileQuotaBytes,
      counts: {},
      tables: [],
      totalRows: 0,
    };
  }

  try {
    const counts = await fetchDatabaseHealthCounts(client);
    const totalRows = Object.values(counts).reduce((s, v) => s + (typeof v === 'number' ? v : 0), 0);

    // 1. Try exact Postgres byte-level RPC first
    let rpcData = null;
    try {
      const { data, error } = await client.rpc('get_db_storage_stats');
      if (!error && data && typeof data.total_bytes === 'number') {
        rpcData = data;
      }
    } catch (_) {}

    if (rpcData) {
      const usedBytes = Math.max(0, Number(rpcData.total_bytes) || 0);
      const freeBytes = Math.max(0, quotaBytes - usedBytes);
      const usedPct = Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10);
      const fileUsedBytes = Math.max(0, Number(rpcData.storage_objects_bytes) || 0);
      const status = usedPct >= 85 ? 'critical' : usedPct >= 70 ? 'warning' : 'healthy';
      return {
        ok: true,
        status,
        source: 'exact_postgres',
        measuredAt: rpcData.measured_at || new Date().toISOString(),
        quotaMb,
        quotaBytes,
        usedBytes,
        publicTablesBytes: Number(rpcData.public_tables_bytes) || 0,
        freeBytes,
        usedPct,
        fileUsedBytes,
        fileQuotaBytes,
        counts,
        tables: Array.isArray(rpcData.tables) ? rpcData.tables : [],
        totalRows,
      };
    }

    // 2. Fallback: transparent row-count weighted estimate (includes ~9 MB base Postgres system overhead)
    const BASE_PG_OVERHEAD_BYTES = 9 * 1024 * 1024;
    let estimatedPublicBytes = 0;
    const estTables = [];
    for (const t of BACKUP_TABLES) {
      const rowCount = typeof counts[t.name] === 'number' ? counts[t.name] : 0;
      const bytes = rowCount * (ESTIMATED_BYTES_PER_ROW[t.name] || 400);
      estimatedPublicBytes += bytes;
      estTables.push({ table_name: t.name, row_estimate: rowCount, bytes });
    }
    estTables.sort((a, b) => b.bytes - a.bytes);

    const usedBytes = BASE_PG_OVERHEAD_BYTES + Math.round(estimatedPublicBytes * 1.25);
    const freeBytes = Math.max(0, quotaBytes - usedBytes);
    const usedPct = Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10);
    const status = usedPct >= 85 ? 'critical' : usedPct >= 70 ? 'warning' : 'healthy';

    return {
      ok: true,
      status,
      source: 'estimated',
      measuredAt: new Date().toISOString(),
      quotaMb,
      quotaBytes,
      usedBytes,
      publicTablesBytes: estimatedPublicBytes,
      freeBytes,
      usedPct,
      fileUsedBytes: 0,
      fileQuotaBytes,
      counts,
      tables: estTables,
      totalRows,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      source: 'none',
      error: err?.message || 'Could not reach this school Supabase database.',
      quotaMb,
      quotaBytes,
      usedBytes: 0,
      freeBytes: quotaBytes,
      usedPct: 0,
      fileUsedBytes: 0,
      fileQuotaBytes,
      counts: {},
      tables: [],
      totalRows: 0,
    };
  }
}
