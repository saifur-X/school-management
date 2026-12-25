'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Terminal, ShieldCheck, KeyRound, Lock, Eye, EyeOff, Loader2,
  AlertCircle, CheckCircle2, Building2, Users, Sliders, Database,
  Activity, Download, Upload, Copy, Check, Plus, Trash2, Edit,
  RotateCcw, RefreshCw, PhoneCall, Mail, Clock, FileJson, Save,
  MessageCircle, ExternalLink, LogOut, Sparkles, AlertTriangle, UserPlus, Globe, Palette,
} from 'lucide-react';
import {
  supabase,
  isSupabaseConfigured,
  isServiceRoleKey,
  getActiveSchoolConnection,
  setActiveSchoolConnection,
  clearActiveSchoolConnection,
  createSchoolClient,
} from '../../lib/supabase';
import { normalizeImageUrl, isGoogleDriveUrl, handleImgError } from '../../lib/imageUrl';
import ThemeToggle from '../../components/ThemeToggle';
import SystemResetModal from '../../components/SystemResetModal';
import { IdCardTemplatePicker } from '../../components/IdCardDesign';
import { MarksheetTemplatePicker } from '../../components/MarksheetDesign';
import {
  DEFAULT_TEMPLATE_SETTINGS,
  getIdTemplate,
  getMarksheetTemplate,
  writeCachedTemplateSettings,
} from '../../lib/templates';
import {
  DEFAULT_DEVELOPER_CONTROLS,
  DEFAULT_ENABLED_MODULES,
  DEVELOPER_MODULE_CATALOG,
  LICENSE_PLANS,
  LICENSE_STATUS_OPTIONS,
  BACKUP_TABLES,
  DEVELOPER_SQL_MIGRATION,
  getDeveloperSession,
  setDeveloperSession,
  clearDeveloperSession,
  loadDeveloperControls,
  saveDeveloperControls,
  loadSchoolLicenses,
  upsertSchoolLicense,
  removeSchoolLicense,
  generateClientCode,
  generateLicenseKey,
  generateTempPassword,
  addDaysIso,
  buildHandoverMessage,
  buildCredentialsMessage,
  testSchoolSupabaseConnection,
  provisionSchoolAdminIdCredentials,
  hashPasskey,
  verifyPasskey,
  logDeveloperAudit,
  loadDeveloperAuditLogs,
  fetchDatabaseHealthCounts,
  exportFullBackupJson,
  restoreBackupSafeUpsert,
  getEffectiveLicenseStatus,
} from '../../lib/developerControl';
import {
  deriveSchoolPrefix,
  normalizeSchoolPrefix,
  generateSchoolCode,
  generateAdminLoginId,
  generateSimplePassword,
} from '../../lib/idSystem';
import SectionHelpCard from '../../components/SectionHelpCard';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'clients', label: 'Clients & Keys', icon: Users },
  { id: 'registration', label: 'This School', icon: Building2 },
  { id: 'license', label: 'Software & Modules', icon: Sliders },
  { id: 'backup', label: 'Backup & Security', icon: Database },
];

const EMPTY_SCHOOL_PROFILE = {
  school_name: '', address: '', phone: '', email: '', logo_url: '', cover_url: '',
  estd_year: '', reg_no: '', principal_name: '', website: '', alternate_phone: '',
  board: '', medium: '', upi_id: '', client_code: 'IMS-SCH-001', school_prefix: 'IMS',
};

function makeEmptyLicenseDraft(existingLicenses = []) {
  const takenPrefixes = (existingLicenses || []).map((l) => l.school_prefix || '').filter(Boolean);
  const takenCodes = (existingLicenses || []).map((l) => l.client_code || '').filter(Boolean);
  const prefix = deriveSchoolPrefix('New School', takenPrefixes);
  return {
    id: null,
    school_prefix: prefix,
    client_code: generateSchoolCode(prefix, takenCodes),
    admin_login_id: generateAdminLoginId(prefix),
    license_key: generateLicenseKey('Pro'),
    school_name: '',
    logo_url: '',
    cover_url: '',
    estd_year: '',
    principal_name: '',
    address: '',
    city: '',
    reg_no: '',
    board: '',
    medium: '',
    upi_id: '',
    contact_name: '',
    contact_phone: '',
    alternate_phone: '',
    contact_email: '',
    website: '',
    admin_email: '',
    supabase_url: '',
    supabase_anon_key: '',
    template_settings: { ...DEFAULT_TEMPLATE_SETTINGS },
    plan: 'Pro',
    price: '',
    status: 'pending_activation',
    expiry_date: addDaysIso(365),
    enabled_modules: { ...DEFAULT_ENABLED_MODULES },
    notes: '',
  };
}

export default function OwnerPanelPage() {
  const [authReady, setAuthReady] = useState(false);
  const [ownerSession, setOwnerSession] = useState(null);
  const [devConfig, setDevConfig] = useState(DEFAULT_DEVELOPER_CONTROLS);
  const [draftConfig, setDraftConfig] = useState(DEFAULT_DEVELOPER_CONTROLS);
  const [schemaReady, setSchemaReady] = useState(true);
  const [licensesTableReady, setLicensesTableReady] = useState(true);

  // Login / First-time Setup states
  const [authMode, setAuthMode] = useState('login'); // 'setup' | 'login'
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [setupName, setSetupName] = useState('');
  const [setupPhone, setSetupPhone] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPass, setSetupPass] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Workspace states
  const [tab, setTab] = useState('overview');
  const [school, setSchool] = useState(EMPTY_SCHOOL_PROFILE);
  const [licenses, setLicenses] = useState([]);
  const [healthCounts, setHealthCounts] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const [activeDbConn, setActiveDbConn] = useState(null);
  const [dbTestBusy, setDbTestBusy] = useState(false);
  const [dbTestResult, setDbTestResult] = useState(null);
  const [showAnonKey, setShowAnonKey] = useState(false);

  // Client onboarding modal/form & handover kit state (temp password kept in memory only, never saved to DB)
  const [editingLicense, setEditingLicense] = useState(null);
  const [handoverLicense, setHandoverLicense] = useState(null);
  const [handoverTab, setHandoverTab] = useState('activation'); // 'activation' | 'credentials'
  const [credEmail, setCredEmail] = useState('');
  const [credPass, setCredPass] = useState('');
  const [credShowPass, setCredShowPass] = useState(true);
  const [credBusy, setCredBusy] = useState(false);
  const [credResult, setCredResult] = useState(null);

  // Backup / Restore / Security / Reset
  const [isExporting, setIsExporting] = useState(false);
  const [restorePreview, setRestorePreview] = useState(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const restoreRef = useRef(null);
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [isResetOpen, setIsResetOpen] = useState(false);

  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const copyText = async (text, tag, label = 'Copied!') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(tag);
      showToast(label);
      setTimeout(() => setCopiedId(''), 2000);
    } catch {
      showToast('Copy failed — please copy manually.', 'error');
    }
  };

  const loadAllOwnerData = async () => {
    setLoadingData(true);
    try {
      const conn = getActiveSchoolConnection();
      setActiveDbConn(conn);
      const [cfgRes, licRes, counts, logs] = await Promise.all([
        loadDeveloperControls(),
        loadSchoolLicenses(),
        fetchDatabaseHealthCounts(),
        loadDeveloperAuditLogs(50),
      ]);
      if (cfgRes?.config) {
        setDevConfig(cfgRes.config);
        setDraftConfig(cfgRes.config);
      }
      setSchemaReady(Boolean(cfgRes?.schemaReady));
      setLicenses(licRes?.licenses || []);
      setLicensesTableReady(Boolean(licRes?.licensesTableReady));
      setHealthCounts(counts || {});
      setAuditLogs(logs || []);

      if (conn?.has_custom_db || isSupabaseConfigured) {
        try {
          const { data } = await supabase.from('school_settings').select('*').eq('id', 1).maybeSingle();
          if (data) setSchool((prev) => ({ ...EMPTY_SCHOOL_PROFILE, ...data }));
        } catch (_) {}
      }
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    let alive = true;
    const boot = async () => {
      const cfgRes = await loadDeveloperControls();
      if (!alive) return;
      const cfg = cfgRes.config || DEFAULT_DEVELOPER_CONTROLS;
      setDevConfig(cfg);
      setDraftConfig(cfg);
      setSchemaReady(Boolean(cfgRes.schemaReady));
      setAuthMode(cfg.dev_passkey_hash ? 'login' : 'setup');
      setLoginEmail(cfg.dev_owner_id || cfg.dev_owner_email || 'OWNER');

      const existing = getDeveloperSession();
      if (existing?.active) {
        setOwnerSession(existing);
        loadAllOwnerData();
      }
      setAuthReady(true);
    };
    boot();
    return () => { alive = false; };
  }, []);

  const handleSetupOwner = async (e) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthError('');
    if (setupPass.trim().length < 8) {
      setAuthError('Owner Master Password must be at least 8 characters.');
      return;
    }
    if (setupPass.trim() !== setupConfirm.trim()) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const hash = await hashPasskey(setupPass.trim());
      const cleanOwnerId = (setupEmail.trim() || 'OWNER').toUpperCase().replace(/\s+/g, '');
      const nextCfg = {
        ...devConfig,
        dev_passkey_hash: hash,
        dev_owner_id: cleanOwnerId,
        dev_owner_email: setupEmail.includes('@') ? setupEmail.trim().toLowerCase() : (devConfig.dev_owner_email || ''),
        dev_support_name: setupName.trim() || 'Software Owner',
        dev_support_phone: setupPhone.trim(),
      };
      const saved = await saveDeveloperControls(nextCfg);
      const sess = setDeveloperSession({
        actor: nextCfg.dev_support_name,
        email: cleanOwnerId,
      });
      await logDeveloperAudit('OWNER_CLAIMED', `Standalone Owner Panel initialized (ID: ${cleanOwnerId})`, nextCfg.dev_support_name);
      setDevConfig(saved.config);
      setDraftConfig(saved.config);
      setSchemaReady(saved.schemaReady);
      setOwnerSession(sess);
      await loadAllOwnerData();
      showToast(`Owner Panel activated! Your Developer ID: ${cleanOwnerId}`);
    } catch (err) {
      setAuthError(err?.message || 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOwnerLogin = async (e) => {
    e.preventDefault();
    if (authBusy) return;
    setAuthError('');
    const entered = loginEmail.trim().toUpperCase();
    const expectedId = String(devConfig.dev_owner_id || 'OWNER').trim().toUpperCase();
    const expectedEmail = String(devConfig.dev_owner_email || '').trim().toUpperCase();
    if (entered && entered !== expectedId && (!expectedEmail || entered !== expectedEmail)) {
      setAuthError(`Developer Login ID does not match registered owner ID.`);
      return;
    }
    setAuthBusy(true);
    try {
      const ok = await verifyPasskey(loginPass.trim(), devConfig.dev_passkey_hash);
      if (!ok) {
        setAuthError('Invalid Owner Master Password.');
        setAuthBusy(false);
        return;
      }
      const sess = setDeveloperSession({
        actor: devConfig.dev_support_name || 'Owner',
        email: expectedId || entered,
      });
      await logDeveloperAudit('OWNER_UNLOCK', `Owner signed in to standalone /owner panel (${expectedId})`, sess.actor);
      setOwnerSession(sess);
      setLoginPass('');
      await loadAllOwnerData();
    } catch (err) {
      setAuthError(err?.message || 'Login failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleOwnerSignOut = () => {
    clearDeveloperSession();
    setOwnerSession(null);
    setAuthMode(devConfig.dev_passkey_hash ? 'login' : 'setup');
  };

  const persistConfig = async (next, action, summary) => {
    setSaving(true);
    try {
      const res = await saveDeveloperControls(next);
      setDevConfig(res.config);
      setDraftConfig(res.config);
      setSchemaReady(res.schemaReady);
      if (action) {
        await logDeveloperAudit(action, summary, ownerSession?.actor || 'Owner');
        const logs = await loadDeveloperAuditLogs(50);
        setAuditLogs(logs);
      }
      if (res.savedToDb) showToast('Saved securely to Supabase!');
      else if (!res.schemaReady) showToast('Saved locally — run v6.0 SQL migration to sync across devices.', 'error');
      else showToast('Warning: ' + (res.error?.message || 'Save issue'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openHandoverModal = (lic, initialTab = 'activation') => {
    const pfx = normalizeSchoolPrefix(lic?.school_prefix || deriveSchoolPrefix(lic?.school_name));
    setHandoverLicense(lic);
    setHandoverTab(initialTab);
    setCredEmail(String(lic?.admin_login_id || generateAdminLoginId(pfx)).trim().toUpperCase());
    setCredPass(generateSimplePassword(pfx));
    setCredShowPass(true);
    setCredResult(null);
  };

  const handleSaveThisSchool = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const normalized = {
        ...school,
        logo_url: normalizeImageUrl(school.logo_url, 800),
        cover_url: normalizeImageUrl(school.cover_url, 1600),
        client_code: draftConfig.client_code || school.client_code || 'IMS-SCH-001',
      };
      setSchool(normalized);
      if (isSupabaseConfigured) {
        let payload = { id: 1, ...normalized };
        let { error } = await supabase.from('school_settings').upsert(payload, { onConflict: 'id' });
        for (const col of ['client_code', 'affiliation_note', 'upi_id']) {
          if (error && String(error.message || '').toLowerCase().includes(col)) {
            const p = { ...payload };
            delete p[col];
            payload = p;
            const retry = await supabase.from('school_settings').upsert(payload, { onConflict: 'id' });
            error = retry.error;
          }
        }
        if (error) {
          showToast('Save failed: ' + error.message, 'error');
          return;
        }
      }
      try { localStorage.setItem('school_brand_cache', JSON.stringify(normalized)); } catch (_) {}
      await persistConfig(
        { ...draftConfig, client_code: normalized.client_code },
        'SCHOOL_REGISTERED',
        `Updated registration for "${normalized.school_name || 'School'}" (${normalized.client_code})`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTestClientDb = async () => {
    if (!editingLicense || dbTestBusy) return;
    setDbTestBusy(true);
    setDbTestResult(null);
    try {
      const res = await testSchoolSupabaseConnection(
        editingLicense.supabase_url,
        editingLicense.supabase_anon_key
      );
      setDbTestResult(res);
    } finally {
      setDbTestBusy(false);
    }
  };

  const handleResetToMasterDb = async () => {
    clearActiveSchoolConnection();
    setActiveDbConn(null);
    await loadAllOwnerData();
    showToast('Switched back to Master DB.');
  };

  const handleSaveClientLicense = async (e) => {
    e.preventDefault();
    if (!editingLicense?.school_name?.trim()) return;
    if (editingLicense.supabase_anon_key && isServiceRoleKey(editingLicense.supabase_anon_key)) {
      showToast('BLOCKED: Never paste service_role key! Use the public anon key.', 'error');
      return;
    }
    setSaving(true);
    try {
      const isNew = !editingLicense.id;
      const prepared = {
        ...editingLicense,
        logo_url: normalizeImageUrl(editingLicense.logo_url, 800),
        cover_url: normalizeImageUrl(editingLicense.cover_url, 1600),
      };
      const res = await upsertSchoolLicense(prepared);
      const licRes = await loadSchoolLicenses();
      setLicenses(licRes.licenses);
      setLicensesTableReady(licRes.licensesTableReady);
      await logDeveloperAudit(
        isNew ? 'LICENSE_ISSUED' : 'LICENSE_UPDATED',
        `${isNew ? 'Issued' : 'Updated'} license ${res.license.license_key} for "${res.license.school_name}" (${res.license.plan})${res.license.supabase_url ? ' [Dedicated DB]' : ''}`,
        ownerSession?.actor || 'Owner'
      );
      setAuditLogs(await loadDeveloperAuditLogs(50));
      setEditingLicense(null);
      setDbTestResult(null);
      if (isNew) openHandoverModal(res.license, 'activation');
      showToast(res.savedToDb ? 'Client license saved to Master DB!' : 'Saved locally — run v5.6 SQL to sync globally.');
    } catch (err) {
      showToast(err?.message || 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickLicenseAction = async (lic, updates, auditAction, auditSummary) => {
    const res = await upsertSchoolLicense({ ...lic, ...updates });
    const licRes = await loadSchoolLicenses();
    setLicenses(licRes.licenses);
    await logDeveloperAudit(auditAction, auditSummary, ownerSession?.actor || 'Owner');
    setAuditLogs(await loadDeveloperAuditLogs(50));
    showToast(auditSummary);
    return res.license;
  };

  const handleApplyLicenseToThisInstance = async (lic) => {
    const hasCustomDb = Boolean(
      lic.supabase_url &&
      lic.supabase_anon_key &&
      !isServiceRoleKey(lic.supabase_anon_key)
    );

    const conn = setActiveSchoolConnection({
      client_code: lic.client_code,
      supabase_url: hasCustomDb ? lic.supabase_url : '',
      supabase_anon_key: hasCustomDb ? lic.supabase_anon_key : '',
    });
    setActiveDbConn(conn);

    const fullAddress = lic.address || lic.city || '';
    const mergedSchool = {
      ...school,
      school_name: lic.school_name || school.school_name || '',
      logo_url: lic.logo_url ? normalizeImageUrl(lic.logo_url, 800) : (school.logo_url || ''),
      cover_url: lic.cover_url ? normalizeImageUrl(lic.cover_url, 1600) : (school.cover_url || ''),
      estd_year: lic.estd_year || school.estd_year || '',
      reg_no: lic.reg_no || school.reg_no || '',
      board: lic.board || school.board || '',
      medium: lic.medium || school.medium || '',
      upi_id: lic.upi_id || school.upi_id || '',
      principal_name: lic.principal_name || school.principal_name || '',
      phone: lic.contact_phone || school.phone || '',
      alternate_phone: lic.alternate_phone || school.alternate_phone || '',
      email: lic.contact_email || lic.admin_email || school.email || '',
      website: lic.website || school.website || '',
      address: fullAddress || school.address || '',
      client_code: lic.client_code || school.client_code || 'IMS-SCH-001',
    };
    setSchool(mergedSchool);

    const targetDb = hasCustomDb
      ? createSchoolClient(lic.supabase_url, lic.supabase_anon_key, lic.client_code)
      : supabase;

    if (targetDb && (hasCustomDb || isSupabaseConfigured)) {
      let payload = { id: 1, ...mergedSchool };
      let { error } = await targetDb.from('school_settings').upsert(payload, { onConflict: 'id' });
      for (const col of ['client_code', 'affiliation_note', 'upi_id', 'cover_url', 'estd_year', 'principal_name', 'website', 'alternate_phone', 'board', 'medium']) {
        if (error && String(error.message || '').toLowerCase().includes(col)) {
          const p = { ...payload };
          delete p[col];
          payload = p;
          const retry = await targetDb.from('school_settings').upsert(payload, { onConflict: 'id' });
          error = retry.error;
        }
      }
    }
    try { localStorage.setItem('school_brand_cache', JSON.stringify(mergedSchool)); } catch (_) {}

    if (hasCustomDb) {
      await logDeveloperAudit(
        'DEDICATED_DB_CONNECTED',
        `Connected Owner Panel to "${lic.school_name}" (${lic.client_code}) dedicated DB & synced profile`,
        ownerSession?.actor || 'Owner'
      );
      await loadAllOwnerData();
      showToast(`Connected to ${lic.school_name}'s dedicated Supabase DB!`);
      return;
    }

    const nextModules = { ...DEFAULT_ENABLED_MODULES, ...(lic.enabled_modules || {}) };
    await persistConfig(
      {
        ...draftConfig,
        client_code: lic.client_code,
        license_plan: lic.plan,
        license_status: lic.status,
        license_expiry: lic.expiry_date || '',
        enabled_modules: nextModules,
      },
      'INSTANCE_SYNCED',
      `Applied "${lic.school_name}" (${lic.client_code}) profile, license & modules to this portal`
    );
  };

  const handleProvisionAdminAccount = async () => {
    if (!handoverLicense || credBusy) return;
    setCredBusy(true);
    setCredResult(null);
    try {
      const pfx = normalizeSchoolPrefix(handoverLicense.school_prefix || deriveSchoolPrefix(handoverLicense.school_name));
      const finalAdminId = String(credEmail || handoverLicense.admin_login_id || generateAdminLoginId(pfx)).trim().toUpperCase();
      const res = await provisionSchoolAdminIdCredentials({
        license: handoverLicense,
        adminLoginId: finalAdminId,
        password: credPass,
      });
      setCredResult(res);
      if (res.status === 'ready') {
        const licRes = await loadSchoolLicenses();
        setLicenses(licRes.licenses);
        const refreshed = licRes.licenses.find((l) => l.license_key === handoverLicense.license_key);
        if (refreshed) setHandoverLicense(refreshed);
        await logDeveloperAudit(
          'ADMIN_ID_PROVISIONED',
          `Admin ID & password set for ${handoverLicense.school_name} (${finalAdminId})`,
          ownerSession?.actor || 'Owner'
        );
        setAuditLogs(await loadDeveloperAuditLogs(50));
      }
    } finally {
      setCredBusy(false);
    }
  };

  const handleDeleteLicenseRecord = async (lic) => {
    await removeSchoolLicense(lic);
    const licRes = await loadSchoolLicenses();
    setLicenses(licRes.licenses);
    await logDeveloperAudit('LICENSE_REMOVED', `Removed license record ${lic.client_code} ("${lic.school_name}") — zero school DB data deleted`, ownerSession?.actor || 'Owner');
    setAuditLogs(await loadDeveloperAuditLogs(50));
    showToast('License card removed (zero school data deleted).');
  };

  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      const res = await exportFullBackupJson({
        schoolName: school.school_name || 'i-MS-School',
        actor: ownerSession?.actor || 'Owner',
        devConfig: draftConfig,
      });
      setDevConfig((p) => ({ ...p, last_backup_at: res.exportedAt, last_backup_summary: { total_records: res.totalRecords, counts: res.counts, filename: res.filename } }));
      setAuditLogs(await loadDeveloperAuditLogs(50));
      showToast(`Backup downloaded: ${res.totalRecords} records (${res.filename})`);
    } catch (err) {
      showToast('Backup failed: ' + (err?.message || 'Unknown error'), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSelectRestore = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed.format !== 'ims-erp-backup-v1' || !parsed.tables) {
          showToast('Invalid backup file format.', 'error');
          return;
        }
        setRestorePreview({ filename: file.name, data: parsed });
      } catch {
        showToast('Could not parse backup JSON.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!restorePreview?.data) return;
    setIsRestoring(true);
    try {
      const res = await restoreBackupSafeUpsert(restorePreview.data, ownerSession?.actor || 'Owner');
      setRestorePreview(null);
      await loadAllOwnerData();
      showToast(`Safe upsert restored ${res.totalRestored} rows (zero deletions)!`);
    } catch (err) {
      showToast('Restore failed: ' + (err?.message || 'Unknown error'), 'error');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleRotatePassword = async (e) => {
    e.preventDefault();
    if (newPass.trim().length < 8) {
      showToast('Owner Master Password must be at least 8 characters.', 'error');
      return;
    }
    if (newPass.trim() !== confirmNewPass.trim()) {
      showToast('Passwords do not match.', 'error');
      return;
    }
    const nextHash = await hashPasskey(newPass.trim());
    setNewPass('');
    setConfirmNewPass('');
    await persistConfig(
      { ...draftConfig, dev_passkey_hash: nextHash },
      'OWNER_PASSWORD_ROTATED',
      'Owner Master Password was rotated'
    );
  };

  // ===================== AUTH GATE =====================
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#07110F] text-white flex items-center justify-center text-xs">
        <Loader2 className="animate-spin mr-2 text-teal-400" size={18} /> Loading Owner Panel...
      </div>
    );
  }

  if (!ownerSession) {
    return (
      <div className="min-h-[100dvh] bg-[#07110F] text-slate-100 flex items-center justify-center p-4 sm:p-6 font-sans relative overflow-hidden">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="w-full max-w-md relative z-10 rounded-2xl bg-[#0E1F1C] border border-teal-500/25 shadow-2xl overflow-hidden">
          <div className="p-6 sm:p-7 border-b border-white/10">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-teal-500/15 border border-teal-400/35 text-teal-300 flex items-center justify-center">
                  <Terminal size={20} />
                </div>
                <div>
                  <h1 className="text-lg font-bold tracking-tight text-white">
                    {authMode === 'setup' ? 'Setup Owner Command Panel' : 'Owner Command Panel'}
                  </h1>
                  <p className="text-[11px] text-teal-200/75">
                    Completely separate from school logins
                  </p>
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-300/80 leading-relaxed">
              {authMode === 'setup'
                ? 'Create your private Developer Login ID (e.g. OWNER) & Master Password (8+ chars). No email required. Schools never see this route.'
                : 'Private vendor portal for issuing school prefixes, license keys, module permissions, and zero-loss backups.'}
            </p>
          </div>

          <div className="p-6 sm:p-7">
            {authError && (
              <div role="alert" className="mb-4 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 px-3.5 py-2.5 text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {authMode === 'setup' ? (
              <form onSubmit={handleSetupOwner} className="space-y-3.5">
                <input
                  type="text"
                  placeholder="Your Name / Software Brand *"
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-400"
                  required
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="tel"
                    placeholder="Support Phone"
                    value={setupPhone}
                    onChange={(e) => setSetupPhone(e.target.value)}
                    className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 font-mono focus:outline-none focus:border-teal-400"
                  />
                  <input
                    type="text"
                    placeholder="Developer ID (default: OWNER)"
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value.toUpperCase())}
                    className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 font-mono focus:outline-none focus:border-teal-400"
                  />
                </div>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    placeholder="Create Owner Master Password (8+ chars) *"
                    value={setupPass}
                    onChange={(e) => setSetupPass(e.target.value)}
                    className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 pr-10 text-xs text-white placeholder:text-slate-400 font-mono focus:outline-none focus:border-teal-400"
                    required
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-2.5 text-slate-400 hover:text-white">
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="Confirm Owner Master Password *"
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 font-mono focus:outline-none focus:border-teal-400"
                  required
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold py-3 text-xs flex items-center justify-center gap-2 transition disabled:opacity-60 mt-1"
                >
                  {authBusy ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
                  <span>Create Owner Account &amp; Enter Panel</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleOwnerLogin} className="space-y-4">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Developer Login ID</label>
                  <input
                    type="text"
                    placeholder="OWNER"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value.toUpperCase())}
                    className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 font-mono focus:outline-none focus:border-teal-400"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Owner Master Password</label>
                  <div className="relative">
                    <Lock size={14} className="absolute left-3.5 top-3 text-slate-400" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      placeholder="Enter Owner Master Password"
                      value={loginPass}
                      onChange={(e) => setLoginPass(e.target.value)}
                      className="w-full rounded-xl bg-white/[0.06] border border-white/15 pl-10 pr-10 py-2.5 text-xs text-white placeholder:text-slate-400 font-mono focus:outline-none focus:border-teal-400"
                      required
                    />
                    <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-2.5 text-slate-400 hover:text-white">
                      {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold py-3 text-xs flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {authBusy ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />}
                  <span>Sign In to Owner Panel</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ===================== METRICS =====================
  const totalSales = licenses.reduce((sum, l) => sum + Number(l.price || 0), 0);
  const activeClients = licenses.filter((l) => l.status === 'active').length;
  const pendingClients = licenses.filter((l) => l.status === 'pending_activation').length;
  const totalDbRows = Object.values(healthCounts).reduce((s, v) => s + (typeof v === 'number' ? v : 0), 0);
  const effectiveStatus = getEffectiveLicenseStatus(devConfig);

  const openWhatsAppHandover = (lic) => {
    const msg = buildHandoverMessage({
      license: lic,
      softwareName: devConfig.software_name,
      supportName: devConfig.dev_support_name,
      supportPhone: devConfig.dev_support_phone,
      supportEmail: devConfig.dev_support_email,
    });
    const cleanPhone = String(lic.contact_phone || '').replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noreferrer');
  };

  const openWhatsAppCredentials = () => {
    if (!handoverLicense) return;
    const pfx = normalizeSchoolPrefix(handoverLicense.school_prefix || deriveSchoolPrefix(handoverLicense.school_name));
    const msg = buildCredentialsMessage({
      schoolName: handoverLicense.school_name,
      clientCode: handoverLicense.client_code,
      schoolPrefix: pfx,
      adminLoginId: credEmail.trim().toUpperCase(),
      tempPassword: credPass.trim(),
      softwareName: devConfig.software_name,
      supportName: devConfig.dev_support_name,
      supportPhone: devConfig.dev_support_phone,
    });
    const cleanPhone = String(handoverLicense.contact_phone || '').replace(/\D/g, '');
    const waPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noreferrer');
  };

  return (
    <div className="min-h-screen cream-canvas text-ink font-sans">
      <SystemResetModal
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        adminEmail={devConfig.dev_owner_id || devConfig.dev_owner_email || 'OWNER'}
        schoolName={school.school_name || 'i-MS-School'}
        devConfig={devConfig}
        counts={{
          students: healthCounts.students ?? 0,
          staff: healthCounts.staff ?? 0,
          transactions: healthCounts.erp_transactions ?? 0,
          notices: healthCounts.notices ?? 0,
        }}
        onResetComplete={loadAllOwnerData}
        showToast={showToast}
      />

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[120] px-4 py-3 rounded-xl text-xs font-semibold shadow-xl border animate-fade-in ${
          toast.type === 'error'
            ? 'bg-rose-600 text-white border-rose-500'
            : 'bg-[#0E1F1C] text-white border-teal-500/40'
        }`}>
          {toast.msg}
        </div>
      )}

      {/* Handover Kit & Credentials Modal */}
      {handoverLicense && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setHandoverLicense(null)}
        >
          <div
            className="editorial-panel rounded-2xl max-w-xl w-full overflow-hidden shadow-elevated modal-spring-in max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0E1F1C] text-white px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                {handoverLicense.logo_url ? (
                  <img
                    src={normalizeImageUrl(handoverLicense.logo_url, 200)}
                    referrerPolicy="no-referrer"
                    onError={handleImgError(handoverLicense.logo_url, false)}
                    alt=""
                    className="w-9 h-9 rounded-lg object-contain bg-white p-0.5 shrink-0"
                  />
                ) : (
                  <Sparkles size={18} className="text-teal-300 shrink-0" />
                )}
                <div className="min-w-0">
                  <h3 className="text-sm font-bold truncate">Handover Kit &amp; School Admin ID</h3>
                  <p className="text-[11px] text-slate-300/80 truncate">{handoverLicense.school_name}</p>
                </div>
              </div>
              <button type="button" onClick={() => setHandoverLicense(null)} className="text-xs text-slate-300 hover:text-white shrink-0 ml-2">Close</button>
            </div>

            {/* Sub-tabs */}
            <div className="px-5 pt-4 flex gap-2 border-b border-line-subtle bg-surface shrink-0">
              <button
                type="button"
                onClick={() => setHandoverTab('activation')}
                className={`px-3.5 py-2 text-xs font-bold border-b-2 transition flex items-center gap-1.5 ${
                  handoverTab === 'activation'
                    ? 'border-[#0D6E5E] text-accent'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                <KeyRound size={13} /> Activation Kit
              </button>
              <button
                type="button"
                onClick={() => setHandoverTab('credentials')}
                className={`px-3.5 py-2 text-xs font-bold border-b-2 transition flex items-center gap-1.5 ${
                  handoverTab === 'credentials'
                    ? 'border-[#0D6E5E] text-accent'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                <UserPlus size={13} /> Admin ID &amp; Password
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {handoverTab === 'activation' ? (
                <>
                  {(() => {
                    const pfx = normalizeSchoolPrefix(handoverLicense.school_prefix || deriveSchoolPrefix(handoverLicense.school_name));
                    const admId = String(handoverLicense.admin_login_id || generateAdminLoginId(pfx)).toUpperCase();
                    const yy = String(new Date().getFullYear()).slice(-2);
                    return (
                      <div className="rounded-xl bg-surface-muted border border-line-subtle p-3.5 font-mono text-xs space-y-1">
                        <p>3-Letter School Prefix: <strong className="text-accent">{pfx}</strong></p>
                        <p>School Code: <strong className="text-ink">{handoverLicense.client_code}</strong></p>
                        <p>Admin Login ID: <strong className="text-ink">{admId}</strong></p>
                        <p>Student ID Format: <strong className="text-emerald-700">{pfx}{yy}0001</strong> · Teacher: <strong>{pfx}T{yy}001</strong></p>
                        <p>License Key: <strong className="text-accent">{handoverLicense.license_key}</strong></p>
                        <p>Plan / Expiry: <strong>{handoverLicense.plan}</strong> · {handoverLicense.expiry_date || 'Perpetual'}</p>
                      </div>
                    );
                  })()}
                  <pre className="rounded-xl bg-surface-muted border border-line-subtle p-3.5 text-[11px] whitespace-pre-wrap font-sans text-ink-secondary max-h-52 overflow-y-auto">
                    {buildHandoverMessage({
                      license: handoverLicense,
                      softwareName: devConfig.software_name,
                      supportName: devConfig.dev_support_name,
                      supportPhone: devConfig.dev_support_phone,
                      supportEmail: devConfig.dev_support_email,
                    })}
                  </pre>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => copyText(
                        buildHandoverMessage({
                          license: handoverLicense,
                          softwareName: devConfig.software_name,
                          supportName: devConfig.dev_support_name,
                          supportPhone: devConfig.dev_support_phone,
                          supportEmail: devConfig.dev_support_email,
                        }),
                        'handover',
                        'Handover message copied!'
                      )}
                      className="btn-outline-forest py-2.5 text-xs flex items-center justify-center gap-1.5"
                    >
                      {copiedId === 'handover' ? <Check size={14} /> : <Copy size={14} />}
                      Copy Handover Kit
                    </button>
                    <button
                      type="button"
                      onClick={() => openWhatsAppHandover(handoverLicense)}
                      className="btn-primary py-2.5 text-xs flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle size={14} /> Send on WhatsApp
                    </button>
                  </div>
                  <p className="text-[11px] text-ink-muted text-center">
                    Schools can set their own Admin password during <code className="font-mono">/activate</code> — or switch to{' '}
                    <button type="button" onClick={() => setHandoverTab('credentials')} className="text-accent font-semibold hover:underline">
                      Admin ID &amp; Password
                    </button>{' '}
                    to create or reset it right now (zero email verification needed!).
                  </p>
                </>
              ) : (
                <>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-[11px] text-emerald-950">
                    <strong>Zero Email Required:</strong> Passwords are stored strictly as a salted SHA-256 hash — no Gmail confirmation or <code>localhost:3000</code> errors. The school signs in on <code>/login</code> using just this ID &amp; Password.
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School Admin Login ID *</label>
                      <input
                        type="text"
                        value={credEmail}
                        onChange={(e) => setCredEmail(e.target.value.toUpperCase())}
                        placeholder="e.g. DPS-ADM-01"
                        className="input-editorial font-mono font-bold tracking-wide"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Admin Password (6+ chars) *</label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <input
                            type={credShowPass ? 'text' : 'password'}
                            value={credPass}
                            onChange={(e) => setCredPass(e.target.value)}
                            placeholder="Set password"
                            className="input-editorial font-mono font-semibold pr-9"
                          />
                          <button
                            type="button"
                            onClick={() => setCredShowPass(!credShowPass)}
                            className="absolute right-2.5 top-2.5 text-ink-muted hover:text-ink"
                          >
                            {credShowPass ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const pfx = normalizeSchoolPrefix(handoverLicense.school_prefix || deriveSchoolPrefix(handoverLicense.school_name));
                            setCredPass(generateSimplePassword(pfx));
                            setCredResult(null);
                          }}
                          className="btn-outline-forest px-3 text-xs inline-flex items-center gap-1 shrink-0"
                        >
                          <RefreshCw size={12} /> Generate
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={credBusy || !credEmail.trim() || credPass.trim().length < 6}
                    onClick={handleProvisionAdminAccount}
                    className="btn-primary w-full py-2.5 text-xs flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    {credBusy ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                    Save Admin ID &amp; Password
                  </button>

                  {credResult && (
                    <div className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                      credResult.status === 'ready'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}>
                      {credResult.status === 'ready' ? (
                        <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-700" />
                      ) : (
                        <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      )}
                      <span>{credResult.message}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={!credEmail.trim() || credPass.trim().length < 6}
                      onClick={() => {
                        const pfx = normalizeSchoolPrefix(handoverLicense.school_prefix || deriveSchoolPrefix(handoverLicense.school_name));
                        copyText(
                          buildCredentialsMessage({
                            schoolName: handoverLicense.school_name,
                            clientCode: handoverLicense.client_code,
                            schoolPrefix: pfx,
                            adminLoginId: credEmail.trim().toUpperCase(),
                            tempPassword: credPass.trim(),
                            softwareName: devConfig.software_name,
                            supportName: devConfig.dev_support_name,
                            supportPhone: devConfig.dev_support_phone,
                          }),
                          'creds',
                          'Admin ID & Password copied!'
                        );
                      }}
                      className="btn-outline-forest py-2.5 text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {copiedId === 'creds' ? <Check size={14} /> : <Copy size={14} />}
                      Copy ID &amp; Password
                    </button>
                    <button
                      type="button"
                      disabled={!credEmail.trim() || credPass.trim().length < 6}
                      onClick={openWhatsAppCredentials}
                      className="btn-primary py-2.5 text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <MessageCircle size={14} /> Send on WhatsApp
                    </button>
                  </div>

                  <p className="text-[10.5px] text-ink-muted leading-relaxed">
                    <strong>Note:</strong> Share this ID &amp; Password directly with the school principal. They can change the password anytime from the dashboard sidebar after signing in.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top Executive Bar */}
      <header className="sticky top-0 z-30 bg-[#0E1F1C] text-white border-b border-teal-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-400/35 text-teal-300 flex items-center justify-center shrink-0">
              <Terminal size={17} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-tight">{devConfig.software_name || 'i MS'} · Owner Panel</span>
                <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase bg-teal-500/20 text-teal-200 border border-teal-400/25">
                  Private
                </span>
              </div>
              <p className="text-[10.5px] text-slate-300/75">
                Signed in as {ownerSession.actor}{ownerSession.email ? ` · ${ownerSession.email}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/activate"
              target="_blank"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-200 transition"
            >
              <ExternalLink size={12} /> /activate
            </Link>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleExportBackup}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
            >
              {isExporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              <span className="hidden sm:inline">Backup</span>
            </button>
            <ThemeToggle compact />
            <button
              type="button"
              onClick={handleOwnerSignOut}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-rose-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
            >
              <LogOut size={13} /> Lock
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-16">
        {/* Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap border transition ${
                  active
                    ? 'bg-[#0D6E5E] text-white border-[#0D6E5E] shadow-sm'
                    : 'bg-surface text-ink-secondary border-line-subtle hover:bg-surface-hover hover:text-ink'
                }`}
              >
                <Icon size={14} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {activeDbConn?.has_custom_db && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
            <span className="inline-flex items-center gap-2 font-semibold">
              <Database size={14} className="text-emerald-700 shrink-0" />
              <span>
                Inspecting Dedicated School DB: <strong className="font-mono">{activeDbConn.client_code}</strong>{' '}
                <span className="font-normal text-emerald-800/80">(This School, Health Counts, Backup &amp; Reset target this school&apos;s database)</span>
              </span>
            </span>
            <button
              type="button"
              onClick={handleResetToMasterDb}
              className="px-3 py-1 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 font-bold text-[11px] transition shrink-0"
            >
              Switch to Master DB
            </button>
          </div>
        )}

        <SectionHelpCard moduleKey="owner" />

        {(!schemaReady || !licensesTableReady) && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className="text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-950">
                <p className="font-bold">Run One-Time Safe SQL Migration (v6.0.0)</p>
                <p className="text-amber-900/80 mt-0.5">
                  Paste <code className="font-mono font-semibold">supabase_v6.0_id_login_isolation.sql</code> on your <strong>Master Supabase DB</strong> (and existing school DBs) to enable 3-letter ID prefixes, ID-only login, and cloud Calendar/Library/Gate Pass. Zero data loss!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText(DEVELOPER_SQL_MIGRATION, 'sql', 'Safe SQL copied!')}
              className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition"
            >
              {copiedId === 'sql' ? <Check size={14} /> : <Copy size={14} />}
              {copiedId === 'sql' ? 'Copied!' : 'Copy Setup SQL'}
            </button>
          </div>
        )}

        {/* ================= OVERVIEW TAB ================= */}
        {tab === 'overview' && (() => {
          const totalClients = Math.max(licenses.length, 1);
          const activePct = Math.round((activeClients / totalClients) * 100);
          const pendingPct = Math.round((pendingClients / totalClients) * 100);
          const otherClients = Math.max(0, licenses.length - activeClients - pendingClients);
          const otherPct = Math.max(0, 100 - activePct - pendingPct);
          return (
          <div className="space-y-5 tab-content-in">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div style={{ '--stagger': 0 }} className="stagger-item editorial-panel kpi-card-pro rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Sold Client Schools</p>
                  <span className="p-1.5 rounded-lg bg-accent-soft text-accent"><Building2 size={14} /></span>
                </div>
                <p className="text-3xl font-extrabold text-ink mt-2 tabular-nums">{licenses.length}</p>
                <p className="text-[11px] text-ink-secondary mt-1">{activeClients} active · {pendingClients} pending</p>
              </div>
              <div style={{ '--stagger': 1 }} className="stagger-item editorial-panel kpi-card-pro rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Total License Value</p>
                  <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700"><Sparkles size={14} /></span>
                </div>
                <p className="text-3xl font-extrabold text-ink mt-2 tabular-nums">₹{totalSales.toLocaleString('en-IN')}</p>
                <p className="text-[11px] text-ink-secondary mt-1">Across registered schools</p>
              </div>
              <div style={{ '--stagger': 2 }} className="stagger-item editorial-panel kpi-card-pro rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">This Portal Status</p>
                  <span className="p-1.5 rounded-lg bg-accent-soft text-accent"><ShieldCheck size={14} /></span>
                </div>
                <p className="text-2xl font-extrabold text-accent mt-2 capitalize">{effectiveStatus.replace('_', ' ')}</p>
                <p className="text-[11px] font-mono text-ink-secondary mt-1">{devConfig.client_code} · {devConfig.license_plan}</p>
              </div>
              <div style={{ '--stagger': 3 }} className="stagger-item editorial-panel kpi-card-pro rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Live DB Records</p>
                  <span className="p-1.5 rounded-lg bg-accent-soft text-accent"><Database size={14} /></span>
                </div>
                <p className="text-3xl font-extrabold text-ink mt-2 tabular-nums">{totalDbRows.toLocaleString('en-IN')}</p>
                <p className="text-[11px] text-ink-secondary mt-1">{BACKUP_TABLES.length} tables monitored</p>
              </div>
            </div>

            {/* Client Portfolio Status Bar */}
            {licenses.length > 0 && (
              <div style={{ '--stagger': 4 }} className="stagger-item editorial-panel rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <p className="font-bold text-ink">Client Portfolio Health</p>
                  <div className="flex items-center gap-3 text-[11px] text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Active ({activeClients})</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Pending ({pendingClients})</span>
                    <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Paused ({otherClients})</span>
                  </div>
                </div>
                <div className="h-3 w-full rounded-full bg-surface-muted overflow-hidden flex">
                  {activePct > 0 && <div className="h-full bg-emerald-600 meter-grow" style={{ width: `${activePct}%` }} />}
                  {pendingPct > 0 && <div className="h-full bg-amber-500 meter-grow" style={{ width: `${pendingPct}%` }} />}
                  {otherPct > 0 && <div className="h-full bg-rose-500 meter-grow" style={{ width: `${otherPct}%` }} />}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div style={{ '--stagger': 5 }} className="stagger-item editorial-panel rounded-2xl p-6 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-ink">Quick Sell &amp; Onboard Flow</h2>
                  <ol className="text-xs text-ink-secondary space-y-2 mt-2.5 list-decimal list-inside leading-relaxed">
                    <li>Click <strong>Onboard New School</strong> to enter details, pick <strong>ID &amp; Marksheet templates</strong> &amp; link its Free Supabase DB.</li>
                    <li>Send the auto-generated <strong>WhatsApp Handover Kit</strong> with School Code, License Key &amp; <code>/login?school=CODE</code>.</li>
                    <li>School activates in 1 minute &amp; signs in with its own isolated Admin credentials.</li>
                  </ol>
                </div>
                <button
                  type="button"
                  onClick={() => { setTab('clients'); setEditingLicense(makeEmptyLicenseDraft(licenses)); }}
                  className="btn-primary py-3 text-xs flex items-center justify-center gap-1.5"
                >
                  <Plus size={14} /> Onboard New School Client
                </button>
              </div>

              <div style={{ '--stagger': 6 }} className="stagger-item editorial-panel rounded-2xl p-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-bold text-ink">Database Safety Counts</h2>
                  <button
                    type="button"
                    onClick={loadAllOwnerData}
                    disabled={loadingData}
                    className="btn-outline-forest px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                  >
                    <RefreshCw size={12} className={loadingData ? 'animate-spin' : ''} /> Refresh
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {BACKUP_TABLES.slice(0, 9).map((t) => (
                    <div key={t.name} className="rounded-xl bg-surface-muted border border-line-subtle px-3 py-2 flex justify-between items-center text-[11px] hover:border-accent/30 transition">
                      <span className="truncate text-ink-secondary">{t.label}</span>
                      <span className="font-bold text-ink ml-2 tabular-nums">
                        {typeof healthCounts[t.name] === 'number' ? healthCounts[t.name] : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          );
        })()}

        {/* ================= CLIENTS & LICENSE KEYS TAB ================= */}
        {tab === 'clients' && (
          <div className="space-y-5 tab-content-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-ink">Client Schools &amp; License Keys</h1>
                <p className="text-xs text-ink-muted mt-0.5">
                  Issue activation keys when selling to a new school, send handover kits via WhatsApp, renew, or suspend anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLicense(makeEmptyLicenseDraft(licenses))}
                className="btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5"
              >
                <Plus size={15} /> Onboard New School
              </button>
            </div>

            {editingLicense && (
              <form onSubmit={handleSaveClientLicense} className="editorial-panel rounded-2xl p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line-subtle">
                  <div>
                    <h2 className="text-base font-bold text-ink">
                      {editingLicense.id ? 'Edit School Registration & License' : 'Register New School Client & Issue Key'}
                    </h2>
                    <p className="text-[11px] text-ink-muted mt-0.5">
                      Each school gets a unique <strong>3-letter prefix</strong> so Student, Teacher &amp; Admin IDs never collide with any other school.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingLicense((p) => ({ ...p, license_key: generateLicenseKey(p.plan) }))}
                    className="btn-outline-forest px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                  >
                    <RefreshCw size={12} /> Regenerate Key
                  </button>
                </div>

                {/* License Identity & Live Prefixed ID Preview */}
                {(() => {
                  const pfx = normalizeSchoolPrefix(editingLicense.school_prefix || deriveSchoolPrefix(editingLicense.school_name));
                  const conflict = licenses.some(
                    (l) =>
                      String(l.school_prefix || '').toUpperCase() === pfx &&
                      String(l.id || '') !== String(editingLicense.id || '') &&
                      l.license_key !== editingLicense.license_key
                  );
                  const yy = String(new Date().getFullYear()).slice(-2);
                  return (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
                        <div>
                          <label className="text-[11px] font-semibold text-ink-secondary block mb-1">3-Letter School Prefix *</label>
                          <input
                            type="text"
                            maxLength={3}
                            value={editingLicense.school_prefix || ''}
                            onChange={(e) => {
                              const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
                              const nextPfx = raw.length === 3 ? raw : (editingLicense.school_prefix || raw);
                              setEditingLicense({
                                ...editingLicense,
                                school_prefix: raw,
                                ...(raw.length === 3 && !editingLicense.id
                                  ? {
                                      client_code: generateSchoolCode(raw, licenses.map((l) => l.client_code)),
                                      admin_login_id: generateAdminLoginId(raw),
                                    }
                                  : {}),
                              });
                            }}
                            placeholder="DPS"
                            className={`input-editorial font-mono font-extrabold tracking-widest uppercase ${conflict ? 'border-rose-500' : ''}`}
                            required
                          />
                          {conflict && (
                            <p className="text-[10px] font-semibold text-rose-600 mt-0.5">Prefix already used by another school!</p>
                          )}
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School Code</label>
                          <input
                            type="text"
                            value={editingLicense.client_code || ''}
                            onChange={(e) => setEditingLicense({ ...editingLicense, client_code: e.target.value.toUpperCase() })}
                            className="input-editorial font-mono font-bold"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Admin Login ID *</label>
                          <input
                            type="text"
                            value={editingLicense.admin_login_id || generateAdminLoginId(pfx)}
                            onChange={(e) => setEditingLicense({ ...editingLicense, admin_login_id: e.target.value.toUpperCase() })}
                            className="input-editorial font-mono font-bold text-ink"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-ink-secondary block mb-1">License Key</label>
                          <input
                            type="text"
                            value={editingLicense.license_key || ''}
                            onChange={(e) => setEditingLicense({ ...editingLicense, license_key: e.target.value.toUpperCase() })}
                            className="input-editorial font-mono font-bold text-accent tracking-wider"
                          />
                        </div>
                      </div>
                      <div className="rounded-xl bg-accent-soft/50 border border-accent/25 px-3.5 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-secondary">
                        <span className="font-bold text-accent">Auto ID Preview:</span>
                        <span className="font-mono">Admin: <strong className="text-ink">{editingLicense.admin_login_id || generateAdminLoginId(pfx)}</strong></span>
                        <span className="font-mono">Teacher: <strong className="text-ink">{pfx}T{yy}001</strong></span>
                        <span className="font-mono">Student: <strong className="text-emerald-700">{pfx}{yy}0001</strong></span>
                        <span className="text-[10.5px] text-ink-muted">(Zero cross-school mixing!)</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Full School Profile */}
                <div className="space-y-3 pt-2 border-t border-line-subtle">
                  <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                    <Building2 size={14} className="text-accent" /> School Profile &amp; Branding (Shown After School Logs In)
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School Name *</label>
                      <input
                        type="text"
                        value={editingLicense.school_name || ''}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          if (!editingLicense.id && nextName.trim().length >= 3) {
                            const takenP = licenses.map((l) => l.school_prefix || '').filter(Boolean);
                            const autoPfx = deriveSchoolPrefix(nextName, takenP);
                            setEditingLicense({
                              ...editingLicense,
                              school_name: nextName,
                              school_prefix: autoPfx,
                              client_code: generateSchoolCode(autoPfx, licenses.map((l) => l.client_code)),
                              admin_login_id: generateAdminLoginId(autoPfx),
                            });
                          } else {
                            setEditingLicense({ ...editingLicense, school_name: nextName });
                          }
                        }}
                        placeholder="e.g. Delhi Public School"
                        className="input-editorial font-semibold"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Govt. Reg / Affiliation No.</label>
                      <input
                        type="text"
                        value={editingLicense.reg_no || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, reg_no: e.target.value })}
                        placeholder="e.g. WBBSE-12345"
                        className="input-editorial"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Established Year</label>
                      <input
                        type="text"
                        value={editingLicense.estd_year || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, estd_year: e.target.value })}
                        placeholder="e.g. 2012"
                        className="input-editorial"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="text-[11px] font-semibold text-ink-secondary mb-1 flex items-center justify-between">
                        <span>School Logo URL (Google Drive / Direct)</span>
                        {isGoogleDriveUrl(editingLicense.logo_url) && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Drive Ready</span>
                        )}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingLicense.logo_url || ''}
                          onChange={(e) => setEditingLicense({ ...editingLicense, logo_url: e.target.value })}
                          placeholder="Paste Google Drive share link or direct logo URL..."
                          className="input-editorial flex-1"
                        />
                        {editingLicense.logo_url && (
                          <img
                            src={normalizeImageUrl(editingLicense.logo_url, 300)}
                            referrerPolicy="no-referrer"
                            onError={handleImgError(editingLicense.logo_url, false)}
                            alt="Logo preview"
                            className="w-10 h-10 rounded-lg object-contain bg-white p-0.5 border border-line-subtle shrink-0"
                          />
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Education Board</label>
                      <input
                        type="text"
                        placeholder="e.g. WBBSE / CBSE"
                        value={editingLicense.board || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, board: e.target.value })}
                        className="input-editorial"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="text-[11px] font-semibold text-ink-secondary mb-1 flex items-center justify-between">
                        <span>Cover Banner URL (Optional, Google Drive / Direct)</span>
                        {isGoogleDriveUrl(editingLicense.cover_url) && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Drive Ready</span>
                        )}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingLicense.cover_url || ''}
                          onChange={(e) => setEditingLicense({ ...editingLicense, cover_url: e.target.value })}
                          placeholder="Campus banner image link..."
                          className="input-editorial flex-1"
                        />
                        {editingLicense.cover_url && (
                          <img
                            src={normalizeImageUrl(editingLicense.cover_url, 400)}
                            referrerPolicy="no-referrer"
                            onError={handleImgError(editingLicense.cover_url, false)}
                            alt="Cover preview"
                            className="w-14 h-10 rounded-lg object-cover border border-line-subtle shrink-0"
                          />
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Medium</label>
                      <select
                        value={editingLicense.medium || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, medium: e.target.value })}
                        className="input-editorial"
                      >
                        <option value="">Select Medium</option>
                        <option value="Bengali">Bengali</option>
                        <option value="English">English</option>
                        <option value="Hindi">Hindi</option>
                        <option value="Arabic">Arabic</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Principal / Headmaster</label>
                      <input
                        type="text"
                        value={editingLicense.principal_name || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, principal_name: e.target.value })}
                        className="input-editorial"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Primary Phone / WhatsApp</label>
                      <input
                        type="tel"
                        value={editingLicense.contact_phone || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, contact_phone: e.target.value })}
                        className="input-editorial font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Alternate / Office Phone</label>
                      <input
                        type="tel"
                        value={editingLicense.alternate_phone || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, alternate_phone: e.target.value })}
                        className="input-editorial font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Official School Email</label>
                      <input
                        type="email"
                        value={editingLicense.contact_email || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, contact_email: e.target.value })}
                        placeholder="info@school.edu"
                        className="input-editorial"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Website URL</label>
                      <input
                        type="url"
                        value={editingLicense.website || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, website: e.target.value })}
                        placeholder="https://..."
                        className="input-editorial"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">City / District</label>
                      <input
                        type="text"
                        value={editingLicense.city || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, city: e.target.value })}
                        placeholder="e.g. Kolkata"
                        className="input-editorial"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Full Postal Address</label>
                      <textarea
                        rows={2}
                        value={editingLicense.address || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, address: e.target.value })}
                        placeholder="Village/Street, P.O., District, State, PIN..."
                        className="input-editorial resize-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School UPI ID (Owner Locked)</label>
                      <input
                        type="text"
                        placeholder="school@okaxis"
                        value={editingLicense.upi_id || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, upi_id: e.target.value })}
                        className="input-editorial font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Admin Login & Commercial Terms */}
                <div className="space-y-3 pt-2 border-t border-line-subtle">
                  <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                    <UserPlus size={14} className="text-accent" /> School Admin Login &amp; Package Details
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Admin Login ID (ID-Only Login)</label>
                      <input
                        type="text"
                        value={editingLicense.admin_login_id || generateAdminLoginId(normalizeSchoolPrefix(editingLicense.school_prefix || deriveSchoolPrefix(editingLicense.school_name)))}
                        onChange={(e) => setEditingLicense({ ...editingLicense, admin_login_id: e.target.value.toUpperCase() })}
                        placeholder="DPS-ADM-01"
                        className="input-editorial font-mono font-bold"
                      />
                      <p className="text-[10px] text-ink-muted mt-0.5">No email login required — used on /login &amp; /activate</p>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Contact Person</label>
                      <input
                        type="text"
                        value={editingLicense.contact_name || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, contact_name: e.target.value })}
                        className="input-editorial"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Plan</label>
                      <select
                        value={editingLicense.plan || 'Pro'}
                        onChange={(e) => setEditingLicense({ ...editingLicense, plan: e.target.value })}
                        className="input-editorial font-semibold"
                      >
                        {LICENSE_PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Sale / AMC Price (₹)</label>
                      <input
                        type="number"
                        value={editingLicense.price ?? ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, price: e.target.value })}
                        placeholder="e.g. 15000"
                        className="input-editorial"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Validity / Expiry</label>
                      <div className="flex gap-1.5">
                        <input
                          type="date"
                          value={editingLicense.expiry_date || ''}
                          onChange={(e) => setEditingLicense({ ...editingLicense, expiry_date: e.target.value })}
                          className="input-editorial flex-1"
                        />
                        <button type="button" onClick={() => setEditingLicense({ ...editingLicense, expiry_date: addDaysIso(30) })} className="btn-outline-forest px-2.5 text-[10px]">+30d</button>
                        <button type="button" onClick={() => setEditingLicense({ ...editingLicense, expiry_date: addDaysIso(365) })} className="btn-outline-forest px-2.5 text-[10px]">+1y</button>
                      </div>
                    </div>
                    <div className="md:col-span-3">
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Notes</label>
                      <input
                        type="text"
                        value={editingLicense.notes || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, notes: e.target.value })}
                        placeholder="Payment terms, AMC reminders, special setup notes..."
                        className="input-editorial"
                      />
                    </div>
                  </div>
                </div>

                {/* Dedicated Supabase Project (Single-Website Multi-DB Routing) */}
                <div className="space-y-3 pt-3 border-t border-line-subtle rounded-xl bg-surface-muted/60 p-4 border">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                      <Database size={14} className="text-accent" /> Dedicated Supabase Database (Optional — 1 Free Project Per School)
                    </p>
                    <button
                      type="button"
                      disabled={dbTestBusy || !editingLicense.supabase_url?.trim() || !editingLicense.supabase_anon_key?.trim()}
                      onClick={handleTestClientDb}
                      className="btn-outline-forest px-3 py-1.5 text-[11px] inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      {dbTestBusy ? <Loader2 size={12} className="animate-spin" /> : <Activity size={12} />}
                      Test Connection
                    </button>
                  </div>
                  <p className="text-[10.5px] text-ink-muted leading-relaxed">
                    Run <code className="font-mono font-semibold text-ink">supabase_NEW_SCHOOL_FULL_SETUP.sql</code> once in this school&apos;s own Supabase project, then paste its Project URL &amp; <strong>public anon key</strong> below. Students/Teachers/Admins will use this <strong>same single website</strong> via School Code <code className="font-mono font-semibold">{editingLicense.client_code}</code>. <strong>Never paste service_role key!</strong>
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School Supabase Project URL</label>
                      <input
                        type="url"
                        value={editingLicense.supabase_url || ''}
                        onChange={(e) => { setEditingLicense({ ...editingLicense, supabase_url: e.target.value }); setDbTestResult(null); }}
                        placeholder="https://xxxxxxxx.supabase.co"
                        className="input-editorial font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School Supabase Public Anon Key</label>
                      <div className="relative">
                        <input
                          type={showAnonKey ? 'text' : 'password'}
                          value={editingLicense.supabase_anon_key || ''}
                          onChange={(e) => { setEditingLicense({ ...editingLicense, supabase_anon_key: e.target.value }); setDbTestResult(null); }}
                          placeholder="eyJhbGciOi... (anon public only)"
                          className="input-editorial font-mono text-xs pr-9"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAnonKey(!showAnonKey)}
                          className="absolute right-2.5 top-2.5 text-ink-muted hover:text-ink"
                        >
                          {showAnonKey ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>
                  {dbTestResult && (
                    <div className={`rounded-lg border px-3 py-2 text-[11.5px] font-medium flex items-center gap-2 ${
                      dbTestResult.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}>
                      {dbTestResult.ok ? <CheckCircle2 size={14} className="shrink-0" /> : <AlertCircle size={14} className="shrink-0" />}
                      <span>{dbTestResult.message}</span>
                    </div>
                  )}
                </div>

                {/* School-Wise ID Card & Marksheet Templates */}
                <div className="space-y-3.5 pt-3 border-t border-line-subtle rounded-xl bg-accent-soft/35 p-4 border border-accent/20">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                      <Palette size={14} className="text-accent" /> School-Wise Document Templates (ID Card &amp; Marksheet)
                    </p>
                    <input
                      type="text"
                      value={editingLicense.template_settings?.academic_session || '2026-27'}
                      onChange={(e) =>
                        setEditingLicense({
                          ...editingLicense,
                          template_settings: {
                            ...DEFAULT_TEMPLATE_SETTINGS,
                            ...(editingLicense.template_settings || {}),
                            academic_session: e.target.value,
                          },
                        })
                      }
                      placeholder="Session 2026-27"
                      className="input-editorial py-1.5 px-3 text-xs font-mono font-bold w-32 bg-surface"
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-ink-secondary">ID Card Style (CR80 Single &amp; Bulk 9/A4)</p>
                    <IdCardTemplatePicker
                      compact
                      value={editingLicense.template_settings?.id_card_template || DEFAULT_TEMPLATE_SETTINGS.id_card_template}
                      onChange={(id) =>
                        setEditingLicense({
                          ...editingLicense,
                          template_settings: {
                            ...DEFAULT_TEMPLATE_SETTINGS,
                            ...(editingLicense.template_settings || {}),
                            id_card_template: id,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-ink-secondary">Marksheet &amp; Broadsheet Style (A4 Landscape)</p>
                    <MarksheetTemplatePicker
                      compact
                      value={editingLicense.template_settings?.marksheet_template || DEFAULT_TEMPLATE_SETTINGS.marksheet_template}
                      onChange={(id) =>
                        setEditingLicense({
                          ...editingLicense,
                          template_settings: {
                            ...DEFAULT_TEMPLATE_SETTINGS,
                            ...(editingLicense.template_settings || {}),
                            marksheet_template: id,
                          },
                        })
                      }
                    />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold text-ink mb-2">Modules &amp; Permissions Included in This School&apos;s Package</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {DEVELOPER_MODULE_CATALOG.map((m) => {
                      const on = m.key === 'profile_edit'
                        ? editingLicense.enabled_modules?.[m.key] === true
                        : editingLicense.enabled_modules?.[m.key] !== false;
                      return (
                        <label
                          key={m.key}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition ${
                            on
                              ? 'bg-accent-soft border-accent/30 text-ink font-medium'
                              : m.key === 'profile_edit'
                                ? 'bg-amber-50/60 border-amber-200 text-amber-900'
                                : 'bg-surface-muted border-line-subtle text-ink-muted'
                          }`}
                        >
                          <span className="truncate" title={m.desc}>{m.label}</span>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() =>
                              setEditingLicense({
                                ...editingLicense,
                                enabled_modules: { ...(editingLicense.enabled_modules || DEFAULT_ENABLED_MODULES), [m.key]: !on },
                              })
                            }
                            className="accent-[#0D6E5E] rounded shrink-0"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-line-subtle">
                  <button type="button" onClick={() => { setEditingLicense(null); setDbTestResult(null); }} className="btn-outline-forest px-4 py-2 text-xs">Cancel</button>
                  <button type="submit" disabled={saving} className="btn-primary px-5 py-2 text-xs inline-flex items-center gap-1.5">
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    {editingLicense.id ? 'Save Registration & License' : 'Issue License & Get Handover Kit'}
                  </button>
                </div>
              </form>
            )}

            {licenses.length === 0 ? (
              <div className="editorial-panel rounded-2xl p-12 text-center">
                <KeyRound size={32} className="mx-auto text-ink-muted mb-2" />
                <p className="text-sm font-bold text-ink">No client licenses issued yet</p>
                <p className="text-xs text-ink-muted mt-1 max-w-md mx-auto">
                  Click &quot;Onboard New School&quot; to register full school details, link its own Supabase Free DB, generate an activation key, and share WhatsApp handover + login link.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {licenses.map((lic) => {
                  const hasCustomDb = Boolean(lic.supabase_url && lic.supabase_anon_key);
                  const loginLink = typeof window !== 'undefined'
                    ? `${window.location.origin}/login?school=${encodeURIComponent(lic.client_code || '')}`
                    : `/login?school=${encodeURIComponent(lic.client_code || '')}`;
                  return (
                  <div key={lic.license_key} className="editorial-panel kpi-card-pro rounded-2xl p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        {lic.logo_url ? (
                          <img
                            src={normalizeImageUrl(lic.logo_url, 200)}
                            referrerPolicy="no-referrer"
                            onError={handleImgError(lic.logo_url, false)}
                            alt=""
                            className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 border border-line-subtle shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                            <Building2 size={18} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-ink truncate">{lic.school_name}</h3>
                          <p className="text-[11px] font-mono text-ink-muted truncate flex items-center gap-1.5">
                            <span>{lic.client_code}{lic.city ? ` · ${lic.city}` : ''}</span>
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-sans font-bold uppercase ${
                              hasCustomDb ? 'bg-emerald-100 text-emerald-800' : 'bg-surface-muted text-ink-muted border border-line-subtle'
                            }`}>
                              {hasCustomDb ? 'Dedicated DB' : 'Master DB'}
                            </span>
                          </p>
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                        lic.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : lic.status === 'pending_activation'
                            ? 'bg-blue-100 text-blue-800'
                            : lic.status === 'read_only'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                      }`}>
                        {lic.plan} · {String(lic.status).replace('_', ' ')}
                      </span>
                    </div>

                    <div className="rounded-xl bg-surface-muted border border-line-subtle px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <code className="text-xs font-mono font-bold text-accent tracking-wider truncate">{lic.license_key}</code>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyText(loginLink, `link_${lic.client_code}`, 'Direct Login Link copied!')}
                          className="text-[10px] font-semibold text-ink-secondary hover:text-accent px-2 py-1 rounded bg-surface border border-line-subtle inline-flex items-center gap-1"
                          title="Copy /login?school= link"
                        >
                          {copiedId === `link_${lic.client_code}` ? <Check size={11} /> : <ExternalLink size={11} />}
                          Login Link
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(lic.license_key, lic.license_key, 'License Key copied!')}
                          className="text-ink-muted hover:text-accent p-1 shrink-0"
                          title="Copy key"
                        >
                          {copiedId === lic.license_key ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-ink-secondary">
                      <p className="flex items-center gap-1.5 truncate"><PhoneCall size={12} className="text-accent shrink-0" /> {lic.contact_phone || 'No phone'}</p>
                      <p className="flex items-center gap-1.5 truncate"><Clock size={12} className="text-accent shrink-0" /> {lic.expiry_date || 'Perpetual'}</p>
                      <p className="flex items-center gap-1.5 truncate font-mono text-[11px]">
                        <KeyRound size={12} className="text-accent shrink-0" />
                        <span>
                          <strong>{normalizeSchoolPrefix(lic.school_prefix || deriveSchoolPrefix(lic.school_name))}</strong>
                          {' · '}
                          {lic.admin_login_id || generateAdminLoginId(normalizeSchoolPrefix(lic.school_prefix || deriveSchoolPrefix(lic.school_name)))}
                        </span>
                      </p>
                      <p>Profile Edit: <strong className={lic.enabled_modules?.profile_edit === true ? 'text-emerald-700' : 'text-ink-muted'}>{lic.enabled_modules?.profile_edit === true ? 'Allowed' : 'Locked'}</strong></p>
                      <p>Price: <strong className="text-ink">₹{Number(lic.price || 0).toLocaleString('en-IN')}</strong></p>
                      <p>Activations: <strong className="text-ink">{lic.activation_count || 0}</strong></p>
                      <p className="col-span-2 flex flex-wrap items-center gap-1.5 pt-1">
                        {(() => {
                          const idT = getIdTemplate(lic.template_settings?.id_card_template);
                          const msT = getMarksheetTemplate(lic.template_settings?.marksheet_template);
                          return (
                            <>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-muted border border-line-subtle text-ink">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: idT.primary }} />
                                ID: {idT.name}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-muted border border-line-subtle text-ink">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: msT.accent }} />
                                MS: {msT.name}
                              </span>
                            </>
                          );
                        })()}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-3 border-t border-line-subtle">
                      <button
                        type="button"
                        onClick={() => openHandoverModal(lic, 'activation')}
                        className="btn-primary px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                      >
                        <MessageCircle size={12} /> Handover Kit
                      </button>
                      <button
                        type="button"
                        onClick={() => openHandoverModal(lic, 'credentials')}
                        className="btn-outline-forest px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                      >
                        <UserPlus size={12} /> Admin Login
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickLicenseAction(
                          lic,
                          { expiry_date: addDaysIso(365, lic.expiry_date || null), status: 'active' },
                          'LICENSE_RENEWED',
                          `Renewed ${lic.school_name} (+1 year)`
                        )}
                        className="btn-outline-forest px-3 py-1.5 text-[11px]"
                      >
                        +1y Renew
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickLicenseAction(
                          lic,
                          { status: lic.status === 'suspended' ? 'active' : 'suspended' },
                          lic.status === 'suspended' ? 'LICENSE_ACTIVATED' : 'LICENSE_SUSPENDED',
                          `${lic.status === 'suspended' ? 'Activated' : 'Suspended'} ${lic.school_name}`
                        )}
                        className="btn-outline-forest px-3 py-1.5 text-[11px]"
                      >
                        {lic.status === 'suspended' ? 'Activate' : 'Suspend'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyLicenseToThisInstance(lic)}
                        className="btn-outline-forest px-3 py-1.5 text-[11px]"
                      >
                        {hasCustomDb ? 'Connect DB' : 'Apply Here'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDbTestResult(null);
                          setEditingLicense({
                            ...makeEmptyLicenseDraft(),
                            ...lic,
                            enabled_modules: { ...DEFAULT_ENABLED_MODULES, ...(lic.enabled_modules || {}) },
                          });
                        }}
                        className="btn-outline-forest px-2.5 py-1.5 text-[11px]"
                        title="Edit"
                      >
                        <Edit size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteLicenseRecord(lic)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px]"
                        title="Remove card (keeps school DB untouched)"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= THIS SCHOOL REGISTRATION TAB ================= */}
        {tab === 'registration' && (
          <form onSubmit={handleSaveThisSchool} className="editorial-panel rounded-2xl p-6 sm:p-8 space-y-5 tab-content-in">
            <div className="pb-3 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-lg font-bold text-ink">This Portal&apos;s Official School Registration</h1>
                <p className="text-xs text-ink-muted">
                  Shown after login inside the school portal. Profile editing stays locked unless you enable <strong>Allow School Profile Edit</strong> in Software &amp; Modules (UPI ID &amp; license stay Owner-locked always).
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-accent-soft text-accent-text text-[11px] font-semibold inline-flex items-center gap-1">
                <Lock size={12} /> {draftConfig.enabled_modules?.profile_edit === true ? 'School Edit Enabled' : 'Owner Locked'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input type="text" placeholder="Client Code" value={draftConfig.client_code || ''} onChange={(e) => setDraftConfig({ ...draftConfig, client_code: e.target.value })} className="input-editorial font-mono font-bold" />
              <input type="text" placeholder="School Name *" value={school.school_name || ''} onChange={(e) => setSchool({ ...school, school_name: e.target.value })} className="input-editorial font-bold" required />
              <input type="text" placeholder="Govt. Reg / Affiliation No." value={school.reg_no || ''} onChange={(e) => setSchool({ ...school, reg_no: e.target.value })} className="input-editorial" />
              <input type="text" placeholder="Board (WBBSE / CBSE)" value={school.board || ''} onChange={(e) => setSchool({ ...school, board: e.target.value })} className="input-editorial" />
              <select value={school.medium || ''} onChange={(e) => setSchool({ ...school, medium: e.target.value })} className="input-editorial">
                <option value="">Select Medium</option>
                <option value="Bengali">Bengali</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Arabic">Arabic</option>
              </select>
              <input type="text" placeholder="Established Year" value={school.estd_year || ''} onChange={(e) => setSchool({ ...school, estd_year: e.target.value })} className="input-editorial" />
              <input type="text" placeholder="Principal Name" value={school.principal_name || ''} onChange={(e) => setSchool({ ...school, principal_name: e.target.value })} className="input-editorial" />
              <input type="text" placeholder="Primary Phone" value={school.phone || ''} onChange={(e) => setSchool({ ...school, phone: e.target.value })} className="input-editorial font-mono" />
              <input type="text" placeholder="Alternate / WhatsApp" value={school.alternate_phone || ''} onChange={(e) => setSchool({ ...school, alternate_phone: e.target.value })} className="input-editorial font-mono" />
              <input type="email" placeholder="Official Email" value={school.email || ''} onChange={(e) => setSchool({ ...school, email: e.target.value })} className="input-editorial" />
              <input type="url" placeholder="Website URL" value={school.website || ''} onChange={(e) => setSchool({ ...school, website: e.target.value })} className="input-editorial" />
              <input type="text" placeholder="Locked School UPI ID (school@okaxis)" value={school.upi_id || ''} onChange={(e) => setSchool({ ...school, upi_id: e.target.value })} className="input-editorial font-mono" />
              <div className="flex items-center gap-2">
                <input type="text" placeholder="Logo URL (Drive / Direct)" value={school.logo_url || ''} onChange={(e) => setSchool({ ...school, logo_url: e.target.value })} className="input-editorial flex-1" />
                {isGoogleDriveUrl(school.logo_url) && <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Drive</span>}
                {school.logo_url && <img src={normalizeImageUrl(school.logo_url, 300)} referrerPolicy="no-referrer" onError={handleImgError(school.logo_url, false)} alt="Logo" className="w-9 h-9 rounded-lg object-contain bg-white border border-line-subtle" />}
              </div>
              <div className="flex items-center gap-2">
                <input type="text" placeholder="Cover Banner URL (Drive / Direct)" value={school.cover_url || ''} onChange={(e) => setSchool({ ...school, cover_url: e.target.value })} className="input-editorial flex-1" />
                {school.cover_url && <img src={normalizeImageUrl(school.cover_url, 400)} referrerPolicy="no-referrer" onError={handleImgError(school.cover_url, false)} alt="Cover" className="w-12 h-9 rounded-lg object-cover border border-line-subtle" />}
              </div>
              <textarea rows={3} placeholder="Full Postal Address" value={school.address || ''} onChange={(e) => setSchool({ ...school, address: e.target.value })} className="input-editorial md:col-span-2 resize-none" />
            </div>

            <button type="submit" disabled={saving} className="btn-primary w-full py-3.5 text-sm inline-flex items-center justify-center gap-2">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              Save Official School Registration
            </button>
          </form>
        )}

        {/* ================= SOFTWARE BRAND, LICENSE & MODULES TAB ================= */}
        {tab === 'license' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const normalizedBrand = {
                ...draftConfig,
                software_name: String(draftConfig.software_name || '').trim() || 'i MS School ERP',
                software_logo_url: draftConfig.software_logo_url ? normalizeImageUrl(draftConfig.software_logo_url, 600) : '',
                software_tagline: String(draftConfig.software_tagline || '').trim() || 'Cloud School Management Platform',
              };
              persistConfig(
                normalizedBrand,
                'LICENSE_UPDATED',
                `Software brand "${normalizedBrand.software_name}" & license: ${normalizedBrand.license_plan} · ${normalizedBrand.license_status}${normalizedBrand.maintenance_mode ? ' · Maintenance ON' : ''}`
              );
            }}
            className="space-y-5 tab-content-in"
          >
            {/* Software Brand Card */}
            <div className="editorial-panel rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line-subtle">
                <div className="flex items-center gap-2">
                  <Globe size={16} className="text-accent" />
                  <div>
                    <h2 className="text-base font-bold text-ink">Your Software Brand (Shown on /login &amp; /activate)</h2>
                    <p className="text-[11px] text-ink-muted">
                      Before login, every user sees <strong>your software&apos;s name &amp; logo</strong>. After login, each school sees their own school name &amp; logo.
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-accent-soft text-accent-text text-[10.5px] font-bold">
                  White-Label
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Software Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. i MS School ERP"
                    value={draftConfig.software_name || ''}
                    onChange={(e) => setDraftConfig({ ...draftConfig, software_name: e.target.value })}
                    className="input-editorial font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Software Tagline</label>
                  <input
                    type="text"
                    placeholder="e.g. Cloud School Management Platform"
                    value={draftConfig.software_tagline || ''}
                    onChange={(e) => setDraftConfig({ ...draftConfig, software_tagline: e.target.value })}
                    className="input-editorial"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-[11px] font-semibold text-ink-secondary mb-1 flex items-center justify-between">
                    <span>Software Logo URL (Google Drive / Direct Image)</span>
                    {isGoogleDriveUrl(draftConfig.software_logo_url) && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Drive Ready</span>
                    )}
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="text"
                      placeholder="Paste your software logo URL (leave empty to show clean default emblem)"
                      value={draftConfig.software_logo_url || ''}
                      onChange={(e) => setDraftConfig({ ...draftConfig, software_logo_url: e.target.value })}
                      className="input-editorial flex-1"
                    />
                    {draftConfig.software_logo_url ? (
                      <img
                        src={normalizeImageUrl(draftConfig.software_logo_url, 400)}
                        referrerPolicy="no-referrer"
                        onError={handleImgError(draftConfig.software_logo_url, false)}
                        alt="Software logo preview"
                        className="w-11 h-11 rounded-xl object-contain bg-white p-1 border border-line-subtle shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-[#0E1F1C] text-teal-300 flex items-center justify-center shrink-0">
                        <Terminal size={18} />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="editorial-panel rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-ink">Active Portal License &amp; Support Contact</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <select value={draftConfig.license_plan || 'Pro'} onChange={(e) => setDraftConfig({ ...draftConfig, license_plan: e.target.value })} className="input-editorial font-semibold">
                  {LICENSE_PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <select value={draftConfig.license_status || 'active'} onChange={(e) => setDraftConfig({ ...draftConfig, license_status: e.target.value })} className="input-editorial font-semibold">
                  {LICENSE_STATUS_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
                <input type="date" value={draftConfig.license_expiry || ''} onChange={(e) => setDraftConfig({ ...draftConfig, license_expiry: e.target.value })} className="input-editorial" />
                <input type="text" placeholder="Support Brand Name" value={draftConfig.dev_support_name || ''} onChange={(e) => setDraftConfig({ ...draftConfig, dev_support_name: e.target.value })} className="input-editorial" />
                <input type="tel" placeholder="Support Phone / WhatsApp" value={draftConfig.dev_support_phone || ''} onChange={(e) => setDraftConfig({ ...draftConfig, dev_support_phone: e.target.value })} className="input-editorial font-mono" />
                <input type="email" placeholder="Support Email" value={draftConfig.dev_support_email || ''} onChange={(e) => setDraftConfig({ ...draftConfig, dev_support_email: e.target.value })} className="input-editorial" />
              </div>
              <label className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted border border-line-subtle p-4 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-ink">Maintenance Mode</p>
                  <p className="text-[11px] text-ink-muted">Pauses school access cleanly during updates (zero data loss).</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(draftConfig.maintenance_mode)}
                  onChange={(e) => setDraftConfig({ ...draftConfig, maintenance_mode: e.target.checked })}
                  className="w-4 h-4 accent-[#0D6E5E]"
                />
              </label>
              {draftConfig.maintenance_mode && (
                <input
                  type="text"
                  value={draftConfig.maintenance_message || ''}
                  onChange={(e) => setDraftConfig({ ...draftConfig, maintenance_message: e.target.value })}
                  className="input-editorial"
                />
              )}
            </div>

            <div className="editorial-panel rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-bold text-ink">Licensed Modules &amp; School Permissions (This Portal)</h2>
                  <p className="text-[11px] text-ink-muted">
                    <strong>Allow School Profile Edit</strong> stays OFF by default — turn it ON only if you want this school to edit their own logo/name/address.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDraftConfig({ ...draftConfig, enabled_modules: { ...DEFAULT_ENABLED_MODULES } })}
                  className="btn-outline-forest px-3 py-1.5 text-[11px]"
                >
                  Reset Defaults
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {DEVELOPER_MODULE_CATALOG.map((m) => {
                  const enabled = m.key === 'profile_edit'
                    ? draftConfig.enabled_modules?.[m.key] === true
                    : draftConfig.enabled_modules?.[m.key] !== false;
                  return (
                    <label
                      key={m.key}
                      className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                        enabled
                          ? 'bg-accent-soft/60 border-accent/30'
                          : m.key === 'profile_edit'
                            ? 'bg-amber-50/70 border-amber-200'
                            : 'bg-surface-muted border-line-subtle opacity-75'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-ink flex items-center gap-1.5">
                          <span>{m.label}</span>
                          {m.key === 'profile_edit' && (
                            <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                              enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {enabled ? 'Unlocked' : 'Locked by default'}
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-ink-muted">{m.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => setDraftConfig({
                          ...draftConfig,
                          enabled_modules: { ...(draftConfig.enabled_modules || DEFAULT_ENABLED_MODULES), [m.key]: !enabled },
                        })}
                        className="mt-0.5 w-4 h-4 accent-[#0D6E5E]"
                      />
                    </label>
                  );
                })}
              </div>
              <button type="submit" disabled={saving} className="btn-primary w-full py-3.5 text-sm inline-flex items-center justify-center gap-2">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                Save Brand, License &amp; Module Settings
              </button>
            </div>
          </form>
        )}

        {/* ================= BACKUP & SECURITY TAB ================= */}
        {tab === 'backup' && (
          <div className="space-y-5 tab-content-in">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="editorial-panel rounded-2xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-ink">Full Database Backup (.json)</h2>
                  <p className="text-xs text-ink-muted mt-1">Snapshots all {BACKUP_TABLES.length} live tables safely including school licenses.</p>
                </div>
                <button type="button" disabled={isExporting} onClick={handleExportBackup} className="btn-primary w-full py-3 text-xs inline-flex items-center justify-center gap-2">
                  {isExporting ? <Loader2 size={15} className="animate-spin" /> : <FileJson size={15} />}
                  Download Full Safety Backup
                </button>
              </div>
              <div className="editorial-panel rounded-2xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-ink">Safe Merge Restore (Upsert-Only)</h2>
                  <p className="text-xs text-ink-muted mt-1">Never deletes existing records — only inserts missing rows and updates matching keys.</p>
                </div>
                <input ref={restoreRef} type="file" accept=".json,application/json" onChange={handleSelectRestore} className="hidden" />
                <button type="button" onClick={() => restoreRef.current?.click()} className="btn-outline-forest w-full py-3 text-xs inline-flex items-center justify-center gap-2">
                  <Upload size={15} /> Select Backup File to Preview
                </button>
              </div>
            </div>

            {restorePreview && (
              <div className="rounded-2xl bg-accent-soft border border-accent/30 p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-bold text-ink">Ready to merge: {restorePreview.filename}</p>
                  <p className="text-ink-secondary">{restorePreview.data.total_records} records (zero deletes)</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setRestorePreview(null)} className="btn-outline-forest px-3 py-2 text-xs">Cancel</button>
                  <button type="button" disabled={isRestoring} onClick={handleConfirmRestore} className="btn-primary px-4 py-2 text-xs">
                    {isRestoring ? 'Restoring...' : 'Confirm Safe Merge'}
                  </button>
                </div>
              </div>
            )}

            <div className="editorial-panel rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-bold text-ink">Private Owner Credentials (Separate From School)</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-ink-secondary block">Developer Login ID (No Email Required)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={draftConfig.dev_owner_id || 'OWNER'}
                      onChange={(e) => setDraftConfig({ ...draftConfig, dev_owner_id: e.target.value.toUpperCase().replace(/\s+/g, '') })}
                      className="input-editorial flex-1 font-mono font-bold uppercase"
                      placeholder="OWNER"
                    />
                    <button
                      type="button"
                      onClick={() => persistConfig(draftConfig, 'OWNER_ID_UPDATED', `Updated Developer Login ID to ${draftConfig.dev_owner_id || 'OWNER'}`)}
                      className="btn-outline-forest px-4 text-xs"
                    >
                      Save
                    </button>
                  </div>
                </div>
                <form onSubmit={handleRotatePassword} className="space-y-2">
                  <label className="text-xs font-semibold text-ink-secondary block">Rotate Owner Master Password (8+ chars)</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input type="password" placeholder="New password" value={newPass} onChange={(e) => setNewPass(e.target.value)} className="input-editorial font-mono" />
                    <input type="password" placeholder="Confirm password" value={confirmNewPass} onChange={(e) => setConfirmNewPass(e.target.value)} className="input-editorial font-mono" />
                  </div>
                  <div className="flex justify-end">
                    <button type="submit" disabled={saving} className="btn-primary px-5 py-2 text-xs">Update Password</button>
                  </div>
                </form>
              </div>
            </div>

            <div className="editorial-panel rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-bold text-ink">Audit Log ({auditLogs.length})</h2>
              <div className="divide-y divide-line-subtle max-h-64 overflow-y-auto">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-ink-muted py-3">No events recorded yet.</p>
                ) : (
                  auditLogs.map((log, i) => (
                    <div key={log.id || i} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                      <div>
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-muted text-accent-text mr-2">{log.action}</span>
                        <span className="text-ink">{log.summary}</span>
                      </div>
                      <span className="text-[10.5px] text-ink-muted shrink-0">{new Date(log.created_at).toLocaleString()}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-rose-950">Backup-Gated Safe System Reset (Owner Only)</h3>
                <p className="text-xs text-rose-800/85 mt-0.5">Never visible anywhere in the school portal. Requires safety backup acknowledgment.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsResetOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <RotateCcw size={14} /> Open Safe Reset
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
