import { supabase, isSupabaseConfigured } from './supabase';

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
  { key: 'profile', label: 'School Profile (View)', desc: 'Read-only campus registration & support view' },
  { key: 'student_portal', label: 'Student Portal', desc: 'Allow students/parents to log in & pay fees' },
];

export const DEFAULT_ENABLED_MODULES = DEVELOPER_MODULE_CATALOG.reduce((acc, m) => {
  acc[m.key] = true;
  return acc;
}, {});

export const DEFAULT_DEVELOPER_CONTROLS = {
  id: 1,
  client_code: 'IMS-SCH-001',
  license_plan: 'Pro',
  license_status: 'active',
  license_expiry: '',
  license_note: '',
  maintenance_mode: false,
  maintenance_message:
    'System is undergoing scheduled technical maintenance. All school data is 100% safe.',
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
];

export const DEVELOPER_SQL_MIGRATION = `-- i MS v5.4.0 Owner Panel & School License Activation SQL (100% Non-Destructive)
CREATE TABLE IF NOT EXISTS public.developer_controls (
  id INTEGER PRIMARY KEY DEFAULT 1,
  client_code TEXT DEFAULT 'IMS-SCH-001',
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
  status TEXT NOT NULL DEFAULT 'pending_activation',
  expiry_date DATE DEFAULT NULL,
  enabled_modules JSONB NOT NULL DEFAULT '${JSON.stringify(DEFAULT_ENABLED_MODULES)}'::jsonb,
  activated_at TIMESTAMPTZ DEFAULT NULL,
  activated_domain TEXT DEFAULT '',
  activation_count INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

// Standalone Owner Panel session (completely isolated from school login!)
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
  if (!devConfig?.enabled_modules) return true;
  if (typeof devConfig.enabled_modules[moduleKey] === 'boolean') {
    return devConfig.enabled_modules[moduleKey];
  }
  return true;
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
    const { data, error } = await supabase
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

  const payload = {
    id: 1,
    client_code: normalized.client_code || 'IMS-SCH-001',
    license_plan: normalized.license_plan || 'Pro',
    license_status: normalized.license_status || 'active',
    license_expiry: normalized.license_expiry || null,
    license_note: normalized.license_note || '',
    maintenance_mode: Boolean(normalized.maintenance_mode),
    maintenance_message: normalized.maintenance_message || '',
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

  const { error } = await supabase.from('developer_controls').upsert(payload, { onConflict: 'id' });
  if (error) {
    if (isSchemaMissingError(error, 'developer_controls')) {
      return { config: normalized, savedToDb: false, schemaReady: false, error };
    }
    return { config: normalized, savedToDb: false, schemaReady: true, error };
  }
  return { config: normalized, savedToDb: true, schemaReady: true, error: null };
}

// =========================================================================
// SaaS License Keys & New School Client Onboarding Helpers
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

export function addDaysIso(days = 365, baseDate = null) {
  const d = baseDate ? new Date(`${baseDate}T00:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

export function buildHandoverMessage({ license, origin = '', supportName = 'Software Provider', supportPhone = '', supportEmail = '' }) {
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : '');
  const activateUrl = `${base}/activate?key=${encodeURIComponent(license.license_key || '')}`;
  const loginUrl = `${base}/login`;
  return [
    `*${license.school_name} — i MS School ERP Activation Details*`,
    ``,
    `Welcome! Your school portal license is ready to activate:`,
    `• Client Code: ${license.client_code}`,
    `• License Key: ${license.license_key}`,
    `• Plan: ${license.plan}`,
    `• Valid Until: ${license.expiry_date || 'Perpetual'}`,
    ``,
    `*How to Activate (Takes 1 minute):*`,
    `1. Open Activation Link: ${activateUrl}`,
    `2. Verify your key & click "Activate Software"`,
    `3. Sign in at ${loginUrl} with the School Admin email & password sent separately.`,
    ``,
    `Support: ${supportName}${supportPhone ? ` · ${supportPhone}` : ''}${supportEmail ? ` · ${supportEmail}` : ''}`,
  ].join('\n');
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
    const { data, error } = await supabase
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
  const nowIso = new Date().toISOString();
  const normalized = {
    client_code: String(licenseDraft.client_code || generateClientCode()).trim().toUpperCase(),
    license_key: String(licenseDraft.license_key || generateLicenseKey(licenseDraft.plan)).trim().toUpperCase(),
    school_name: String(licenseDraft.school_name || '').trim(),
    city: String(licenseDraft.city || '').trim(),
    reg_no: String(licenseDraft.reg_no || '').trim(),
    board: String(licenseDraft.board || '').trim(),
    medium: String(licenseDraft.medium || '').trim(),
    upi_id: String(licenseDraft.upi_id || '').trim(),
    contact_name: String(licenseDraft.contact_name || '').trim(),
    contact_phone: String(licenseDraft.contact_phone || '').trim(),
    contact_email: String(licenseDraft.contact_email || '').trim(),
    plan: licenseDraft.plan || 'Pro',
    price: Number(licenseDraft.price || 0),
    status: licenseDraft.status || 'pending_activation',
    expiry_date: licenseDraft.expiry_date || null,
    enabled_modules: licenseDraft.enabled_modules || { ...DEFAULT_ENABLED_MODULES },
    activated_at: licenseDraft.activated_at || null,
    activated_domain: licenseDraft.activated_domain || '',
    activation_count: Number(licenseDraft.activation_count || 0),
    notes: String(licenseDraft.notes || '').trim(),
    updated_at: nowIso,
  };

  // Persist locally right away for instant UX / offline preview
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
    const dbPayload = { ...normalized };
    if (licenseDraft.id && typeof licenseDraft.id === 'number') {
      dbPayload.id = licenseDraft.id;
    }
    const { data, error } = await supabase
      .from('school_licenses')
      .upsert(dbPayload, { onConflict: 'license_key' })
      .select()
      .maybeSingle();

    if (error) {
      if (isSchemaMissingError(error, 'school_licenses')) {
        return { license: localRecord, savedToDb: false, licensesTableReady: false, error };
      }
      return { license: localRecord, savedToDb: false, licensesTableReady: true, error };
    }
    const saved = data || localRecord;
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
    await supabase.from('school_licenses').delete().eq('license_key', license.license_key);
  } catch (_) {}
  return { removed: true };
}

export async function lookupLicenseByKey(rawKey) {
  const key = String(rawKey || '').trim().toUpperCase();
  if (!key) return { found: false, error: 'Please enter a valid License Key.' };

  // 1. Check Supabase school_licenses table first
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('school_licenses')
        .select('*')
        .eq('license_key', key)
        .maybeSingle();
      if (!error && data) {
        return { found: true, license: data, source: 'supabase' };
      }
    } catch (_) {}
  }

  // 2. Fallback to local cache (for preview/offline environments)
  const localHit = readLocalLicenses().find((x) => String(x.license_key || '').toUpperCase() === key);
  if (localHit) {
    return { found: true, license: localHit, source: 'local' };
  }

  return { found: false, error: 'License Key not found. Please check the key shared by your software provider.' };
}

/**
 * Safe non-destructive software activation for a school.
 * Never deletes any existing students, fees, marks, attendance, or staff!
 */
export async function activateSchoolLicense({ license, principalName = '', phone = '', email = '' }) {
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

  // 1. Mark license active in school_licenses
  const updatedLicense = {
    ...license,
    status: 'active',
    activated_at: license.activated_at || nowIso,
    activated_domain: license.activated_domain || domain,
    activation_count: Number(license.activation_count || 0) + 1,
    contact_name: license.contact_name || principalName.trim(),
    contact_phone: license.contact_phone || phone.trim(),
    contact_email: license.contact_email || email.trim(),
  };
  await upsertSchoolLicense(updatedLicense);

  // 2. Sync active license config into developer_controls (preserving owner passkey & support info!)
  const { config: currentDev } = await loadDeveloperControls();
  await saveDeveloperControls({
    ...currentDev,
    client_code: updatedLicense.client_code,
    license_plan: updatedLicense.plan,
    license_status: 'active',
    license_expiry: updatedLicense.expiry_date || '',
    maintenance_mode: false,
    enabled_modules: updatedLicense.enabled_modules || { ...DEFAULT_ENABLED_MODULES },
  });

  // 3. Safely populate school_settings WITHOUT deleting existing rows or wiping existing fields
  if (isSupabaseConfigured) {
    try {
      const { data: existing } = await supabase
        .from('school_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      const merged = {
        id: 1,
        ...(existing || {}),
        school_name: updatedLicense.school_name || existing?.school_name || '',
        reg_no: updatedLicense.reg_no || existing?.reg_no || '',
        board: updatedLicense.board || existing?.board || '',
        medium: updatedLicense.medium || existing?.medium || '',
        upi_id: updatedLicense.upi_id || existing?.upi_id || '',
        principal_name: existing?.principal_name || principalName.trim() || updatedLicense.contact_name || '',
        phone: existing?.phone || phone.trim() || updatedLicense.contact_phone || '',
        email: existing?.email || email.trim() || updatedLicense.contact_email || '',
        address: existing?.address || updatedLicense.city || '',
        client_code: updatedLicense.client_code,
      };

      let payload = merged;
      let { error } = await supabase.from('school_settings').upsert(payload, { onConflict: 'id' });
      for (const col of ['client_code', 'upi_id']) {
        if (error && String(error.message || '').toLowerCase().includes(col)) {
          const nextP = { ...payload };
          delete nextP[col];
          payload = nextP;
          const retry = await supabase.from('school_settings').upsert(payload, { onConflict: 'id' });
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
    `School "${updatedLicense.school_name}" activated with key ${updatedLicense.license_key} (${updatedLicense.plan})`,
    updatedLicense.contact_name || 'School Onboarding',
    { client_code: updatedLicense.client_code, domain }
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
    await supabase.from('developer_audit_logs').insert({ action, actor, summary, meta });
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
    const { data, error } = await supabase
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

export async function fetchDatabaseHealthCounts() {
  const counts = {};
  if (!isSupabaseConfigured) return counts;
  await Promise.all(
    BACKUP_TABLES.map(async (tbl) => {
      try {
        const { count, error } = await supabase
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

export async function exportFullBackupJson({ schoolName = 'i-MS-School', actor = 'Owner', devConfig = null } = {}) {
  const exportedTables = {};
  const summaryCounts = {};
  const missingTables = [];

  for (const tbl of BACKUP_TABLES) {
    try {
      const { data, error } = await supabase.from(tbl.name).select('*');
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
    app_version: '5.4.0',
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

export async function restoreBackupSafeUpsert(backupJson, actor = 'Owner') {
  if (!backupJson || backupJson.format !== 'ims-erp-backup-v1' || !backupJson.tables) {
    throw new Error('Invalid backup file format. Please select an i MS ERP backup (.json).');
  }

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
      const { error } = await supabase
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
