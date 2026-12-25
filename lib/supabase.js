import { createClient } from '@supabase/supabase-js';

export const ACTIVE_SCHOOL_CONN_KEY = 'ims_active_school_connection_v1';

const MASTER_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const MASTER_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(MASTER_URL && MASTER_ANON_KEY);

if (!isSupabaseConfigured) {
  console.warn(
    'Supabase environment variables are missing. Check .env.local for NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.'
  );
}

/**
 * Master Supabase client — ALWAYS points to the env-configured Owner Control DB.
 * Holds: developer_controls, school_licenses (school directory + routing), developer_audit_logs.
 * Also serves as the default school DB if no dedicated school connection is active.
 */
export const masterSupabase = createClient(
  MASTER_URL || 'https://placeholder.supabase.co',
  MASTER_ANON_KEY || 'placeholder-anon-key',
  {
    auth: {
      storageKey: 'ims-master-auth',
    },
  }
);

/**
 * Checks if a pasted key is a privileged Supabase service_role JWT.
 * Blocks accidental secret exposure in the browser/database directory.
 */
export function isServiceRoleKey(rawKey) {
  const key = String(rawKey || '').trim();
  if (!key) return false;
  if (key.startsWith('sb_secret_')) return true;
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const decoded =
      typeof atob === 'function'
        ? atob(pad)
        : Buffer.from(pad, 'base64').toString('utf8');
    const payload = JSON.parse(decoded);
    return payload?.role === 'service_role';
  } catch {
    return false;
  }
}

export function normalizeSupabaseUrl(rawUrl) {
  return String(rawUrl || '').trim().replace(/\/+$/, '');
}

const clientCache = new Map();

export function createSchoolClient(url, anonKey, storageTag = 'school') {
  const cleanUrl = normalizeSupabaseUrl(url);
  const cleanKey = String(anonKey || '').trim();
  if (!cleanUrl || !cleanKey || isServiceRoleKey(cleanKey)) return null;

  const cacheKey = `${cleanUrl}::${cleanKey.slice(0, 16)}::${storageTag}`;
  if (clientCache.has(cacheKey)) return clientCache.get(cacheKey);

  const safeSlug = String(storageTag || 'school')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 32) || 'school';

  const client = createClient(cleanUrl, cleanKey, {
    auth: {
      storageKey: `ims-school-auth-${safeSlug}`,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  clientCache.set(cacheKey, client);
  return client;
}

export function getActiveSchoolConnection() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_SCHOOL_CONN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.client_code) return null;
    return {
      client_code: String(parsed.client_code).trim().toUpperCase(),
      supabase_url: normalizeSupabaseUrl(parsed.supabase_url),
      supabase_anon_key: String(parsed.supabase_anon_key || '').trim(),
      has_custom_db: Boolean(
        parsed.supabase_url &&
        parsed.supabase_anon_key &&
        !isServiceRoleKey(parsed.supabase_anon_key)
      ),
    };
  } catch {
    return null;
  }
}

export function setActiveSchoolConnection({ client_code, supabase_url = '', supabase_anon_key = '' }) {
  if (typeof window === 'undefined') return null;
  const cleanCode = String(client_code || '').trim().toUpperCase();
  const cleanUrl = normalizeSupabaseUrl(supabase_url);
  const cleanKey = String(supabase_anon_key || '').trim();

  if (cleanKey && isServiceRoleKey(cleanKey)) {
    throw new Error('Security block: service_role key cannot be used in the browser. Use the public anon key.');
  }

  const record = {
    client_code: cleanCode,
    supabase_url: cleanUrl,
    supabase_anon_key: cleanKey,
    has_custom_db: Boolean(cleanUrl && cleanKey),
    connected_at: new Date().toISOString(),
  };
  try {
    localStorage.setItem(ACTIVE_SCHOOL_CONN_KEY, JSON.stringify(record));
  } catch (_) {}
  return record;
}

export function clearActiveSchoolConnection() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ACTIVE_SCHOOL_CONN_KEY);
  } catch (_) {}
}

export function getActiveSchoolClient() {
  if (typeof window === 'undefined') return masterSupabase;
  const conn = getActiveSchoolConnection();
  if (conn?.has_custom_db) {
    const client = createSchoolClient(conn.supabase_url, conn.supabase_anon_key, conn.client_code);
    if (client) return client;
  }
  return masterSupabase;
}

export function isActiveSchoolCustomDb() {
  const conn = getActiveSchoolConnection();
  return Boolean(conn?.has_custom_db);
}

/**
 * Dynamic School Supabase Client Proxy.
 * Routes every existing query across the entire app automatically to the
 * currently connected school's separate Supabase project (or falls back to
 * masterSupabase when no school override is active).
 */
export const supabase = new Proxy(
  {},
  {
    get(_target, prop) {
      const client = getActiveSchoolClient();
      const value = client[prop];
      return typeof value === 'function' ? value.bind(client) : value;
    },
  }
);
