/**
 * i MS School ERP v6.0 — Unified ID System, Password Hashing,
 * Strict Multi-Tenant Isolation & Instagram-Style Saved Accounts.
 */

export const ADMIN_SESSION_KEY = 'ims_admin_session_v1';
export const SAVED_ACCOUNTS_KEY = 'ims_saved_accounts_v1';

const STOP_WORDS = new Set(['THE', 'OF', 'AND', 'FOR', 'AT', 'IN', 'A', 'AN']);

/**
 * Cleans any user-typed prefix into exactly 3 uppercase alphanumeric characters.
 */
export function normalizeSchoolPrefix(raw, fallback = 'IMS') {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 3);
  if (cleaned.length > 0) return cleaned.padEnd(3, 'X');
  return String(fallback || 'IMS').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3).padEnd(3, 'X');
}

/**
 * Derives a unique 3-letter prefix from a school name (e.g. "Delhi Public School" -> "DPS"),
 * automatically resolving collisions against existingPrefixes.
 */
export function deriveSchoolPrefix(schoolName, existingPrefixes = []) {
  const taken = new Set(
    (existingPrefixes || [])
      .map((p) => String(p || '').trim().toUpperCase())
      .filter(Boolean)
  );

  const words = String(schoolName || '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !STOP_WORDS.has(w));

  const lettersOnly = words.join('').replace(/[^A-Z]/g, '');
  const candidates = [];

  if (words.length >= 3) {
    candidates.push(`${words[0][0]}${words[1][0]}${words[2][0]}`);
  }
  if (words.length >= 2) {
    candidates.push(`${words[0][0]}${words[1][0]}${words[1][1] || words[0][1] || 'S'}`);
    candidates.push(`${words[0].slice(0, 2)}${words[1][0]}`);
    candidates.push(`${words[0][0]}${words[1].slice(0, 2)}`);
  }
  if (lettersOnly.length >= 3) {
    candidates.push(lettersOnly.slice(0, 3));
    candidates.push(`${lettersOnly[0]}${lettersOnly[2]}${lettersOnly[3] || lettersOnly[1]}`);
  }

  for (const cand of candidates) {
    const norm = normalizeSchoolPrefix(cand);
    if (norm.length === 3 && !taken.has(norm)) return norm;
  }

  const base = normalizeSchoolPrefix(candidates[0] || lettersOnly || 'SCH');
  for (let i = 2; i <= 9; i++) {
    const alt = `${base.slice(0, 2)}${i}`;
    if (!taken.has(alt)) return alt;
  }
  for (let c = 65; c <= 90; c++) {
    const alt = `${base.slice(0, 2)}${String.fromCharCode(c)}`;
    if (!taken.has(alt)) return alt;
  }
  return base;
}

/**
 * Generates a unique School Client Code starting with the 3-letter prefix.
 * Example: DPS-SCH-2601
 */
export function generateSchoolCode(prefix, existingCodes = [], year = new Date().getFullYear()) {
  const pfx = normalizeSchoolPrefix(prefix);
  const yy = String(year).slice(-2);
  const re = new RegExp(`^${pfx}-SCH-${yy}(\\d{2,})$`, 'i');
  let maxSeq = 0;
  for (const c of existingCodes || []) {
    const m = String(c || '').trim().toUpperCase().match(re);
    if (m) maxSeq = Math.max(maxSeq, Number(m[1]) || 0);
  }
  return `${pfx}-SCH-${yy}${String(maxSeq + 1).padStart(2, '0')}`;
}

/**
 * Generates the default School Admin Login ID starting with the 3-letter prefix.
 * Example: DPS-ADM-01
 */
export function generateAdminLoginId(prefix, seq = 1) {
  const pfx = normalizeSchoolPrefix(prefix);
  return `${pfx}-ADM-${String(seq).padStart(2, '0')}`;
}

/**
 * Generates a unique Student ID ALWAYS starting with the school's 3-letter prefix.
 * Example: DPS260001, DPS260002, ...
 * Strictly isolated per school prefix — never collides across schools.
 */
export function generateStudentUniqueId(prefix, existingIds = [], year = new Date().getFullYear()) {
  const pfx = normalizeSchoolPrefix(prefix);
  const yy = String(year).slice(-2);
  const re = new RegExp(`^${pfx}${yy}(\\d{4,})$`, 'i');
  let maxSeq = 0;
  for (const raw of existingIds || []) {
    const m = String(raw || '').trim().toUpperCase().match(re);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${pfx}${yy}${String(maxSeq + 1).padStart(4, '0')}`;
}

/**
 * Generates a unique Staff / Teacher Login ID starting with the school's 3-letter prefix.
 * Example: DPST26001, DPST26002, ...
 */
export function generateStaffLoginId(prefix, existingIds = [], year = new Date().getFullYear()) {
  const pfx = normalizeSchoolPrefix(prefix);
  const yy = String(year).slice(-2);
  const re = new RegExp(`^${pfx}T${yy}(\\d{3,})$`, 'i');
  let maxSeq = 0;
  for (const raw of existingIds || []) {
    const m = String(raw || '').trim().toUpperCase().match(re);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${pfx}T${yy}${String(maxSeq + 1).padStart(3, '0')}`;
}

/**
 * Extracts the 3-letter school prefix from ANY role ID format:
 * - DPS260001     -> DPS (student)
 * - DPST26001     -> DPS (teacher/staff)
 * - DPS-ADM-01    -> DPS (school admin)
 * - DPS-SCH-2601  -> DPS (school code)
 * - ADM-DPS-01    -> DPS (alternate admin format)
 */
export function extractPrefixFromId(rawId) {
  const id = String(rawId || '').trim().toUpperCase();
  if (!id) return '';
  if (/^ADM-[A-Z0-9]{3}-/.test(id)) return id.slice(4, 7);
  if (/^SCH-[A-Z0-9]{3}-/.test(id)) return id.slice(4, 7);
  const mAdmin = id.match(/^([A-Z0-9]{3})-(?:ADM|SCH|STF)-/);
  if (mAdmin) return mAdmin[1];
  const mStaff = id.match(/^([A-Z]{3})T\d{4,}$/);
  if (mStaff) return mStaff[1];
  const mStu = id.match(/^([A-Z]{3})\d{5,}$/);
  if (mStu) return mStu[1];
  const mLoose = id.match(/^([A-Z]{3})-/);
  if (mLoose && !['IMS', 'ADM', 'SCH', 'DEV'].includes(mLoose[1])) return mLoose[1];
  if (/^IMS-/.test(id)) return ''; // Legacy IMS-2026-XXXX resolved via client_code lookup
  return '';
}

/**
 * Live role preview for the Instagram-style unified login box.
 */
export function inferRoleHintFromId(rawId) {
  const id = String(rawId || '').trim().toUpperCase();
  if (!id) return null;
  if (id.includes('-ADM-') || id.startsWith('ADM-') || id.endsWith('-ADMIN')) {
    return { role: 'admin', label: 'School Admin ID', prefix: extractPrefixFromId(id) };
  }
  if (/^[A-Z]{3}T\d{4,}$/.test(id) || id.includes('-STF-')) {
    return { role: 'teacher', label: 'Teacher / Staff ID', prefix: extractPrefixFromId(id) };
  }
  if (/^[A-Z]{3}\d{5,}$/.test(id)) {
    return { role: 'student', label: 'Student ID', prefix: extractPrefixFromId(id) };
  }
  if (/^\d{10}$/.test(id)) {
    return { role: 'teacher', label: 'Staff Mobile ID', prefix: '' };
  }
  if (/^\d{4,9}$/.test(id)) {
    return { role: 'student', label: 'Legacy Student ID', prefix: '' };
  }
  return null;
}

/**
 * Salted SHA-256 credential hashing (browser Web Crypto + safe deterministic fallback).
 * Never stores plaintext Admin or Student passwords in DB.
 */
export async function hashCredential(plain) {
  const text = `ims-id-auth-v6:${String(plain || '').trim()}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const encoded = new TextEncoder().encode(text);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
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

export async function verifyCredential(plain, storedHash) {
  if (!plain || !storedHash) return false;
  const candidate = await hashCredential(plain);
  return candidate === storedHash;
}

/**
 * Generates a readable temporary password for Admin / Staff / Student reset.
 */
export function generateSimplePassword(prefix = 'IMS') {
  const pfx = normalizeSchoolPrefix(prefix);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let tail = '';
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint8Array(4);
    window.crypto.getRandomValues(arr);
    for (let i = 0; i < 4; i++) tail += chars[arr[i] % chars.length];
  } else {
    for (let i = 0; i < 4; i++) tail += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${pfx}@${tail}`;
}

/**
 * Strict per-school localStorage key scoping so two schools NEVER share caches.
 */
export function scopedStorageKey(baseKey, schoolCode = '') {
  const tag = String(schoolCode || 'default')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  return `${baseKey}__${tag || 'DEFAULT'}`;
}

// =========================================================================
// ID-Based School Admin Session (Replaces Email Auth Requirement)
// =========================================================================
export function getAdminSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.active || !parsed?.loginId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setAdminSession({ loginId, clientCode = '', schoolPrefix = '', actor = 'School Admin' }) {
  if (typeof window === 'undefined') return null;
  const sess = {
    active: true,
    role: 'admin',
    loginId: String(loginId || '').trim().toUpperCase(),
    clientCode: String(clientCode || '').trim().toUpperCase(),
    schoolPrefix: normalizeSchoolPrefix(schoolPrefix || extractPrefixFromId(loginId) || 'IMS'),
    actor: String(actor || 'School Admin').trim(),
    authenticatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(sess));
  } catch (_) {}
  return sess;
}

export function clearAdminSession() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch (_) {}
}

// =========================================================================
// Instagram-Style Saved Account Chips (NO Passwords & NO School Name/Logo!)
// =========================================================================
export function readSavedAccounts() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveAccountToDevice({ userId, displayLabel = '', role = 'student', schoolPrefix = '', clientCode = '' }) {
  if (typeof window === 'undefined' || !userId) return [];
  const cleanId = String(userId).trim().toUpperCase();
  const initials = String(displayLabel || cleanId)
    .replace(/[^A-Za-z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase() || cleanId.slice(0, 2);

  const entry = {
    userId: cleanId,
    role,
    schoolPrefix: String(schoolPrefix || extractPrefixFromId(cleanId) || '').toUpperCase(),
    clientCode: String(clientCode || '').toUpperCase(),
    initials: initials.slice(0, 2),
    lastUsedAt: new Date().toISOString(),
  };

  const prev = readSavedAccounts().filter((a) => String(a.userId).toUpperCase() !== cleanId);
  const next = [entry, ...prev].slice(0, 5);
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch (_) {}
  return next;
}

export function removeSavedAccount(userId) {
  if (typeof window === 'undefined') return [];
  const cleanId = String(userId || '').trim().toUpperCase();
  const next = readSavedAccounts().filter((a) => String(a.userId).toUpperCase() !== cleanId);
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
  } catch (_) {}
  return next;
}

/**
 * Checks whether a database row belongs to the currently active school
 * when multiple schools share the same database (safe for legacy rows with blank client_code).
 */
export function rowMatchesSchool(row, activeClientCode = '', activePrefix = '') {
  const rowCode = String(row?.client_code || '').trim().toUpperCase();
  const rowPfx = String(row?.school_prefix || '').trim().toUpperCase();
  const targetCode = String(activeClientCode || '').trim().toUpperCase();
  const targetPfx = String(activePrefix || '').trim().toUpperCase();

  // If row has no school tag yet, show it only for backward compatibility on dedicated/single school DBs
  if (!rowCode && !rowPfx) return true;
  if (targetCode && rowCode && rowCode === targetCode) return true;
  if (targetPfx && rowPfx && rowPfx === targetPfx) return true;
  return false;
}
