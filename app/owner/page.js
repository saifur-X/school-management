'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Terminal, ShieldCheck, KeyRound, Lock, Eye, EyeOff, Loader2,
  AlertCircle, CheckCircle2, Building2, Users, Sliders, Database,
  Activity, Download, Upload, Copy, Check, Plus, Trash2, Edit,
  RotateCcw, RefreshCw, PhoneCall, Mail, Clock, FileJson, Save,
  MessageCircle, ExternalLink, LogOut, Sparkles, AlertTriangle,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { normalizeImageUrl, isGoogleDriveUrl, handleImgError } from '../../lib/imageUrl';
import ThemeToggle from '../../components/ThemeToggle';
import SystemResetModal from '../../components/SystemResetModal';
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
  addDaysIso,
  buildHandoverMessage,
  hashPasskey,
  verifyPasskey,
  logDeveloperAudit,
  loadDeveloperAuditLogs,
  fetchDatabaseHealthCounts,
  exportFullBackupJson,
  restoreBackupSafeUpsert,
  getEffectiveLicenseStatus,
} from '../../lib/developerControl';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'clients', label: 'Clients & Keys', icon: Users },
  { id: 'registration', label: 'This School', icon: Building2 },
  { id: 'license', label: 'License & Modules', icon: Sliders },
  { id: 'backup', label: 'Backup & Security', icon: Database },
];

const EMPTY_SCHOOL_PROFILE = {
  school_name: '', address: '', phone: '', email: '', logo_url: '', cover_url: '',
  estd_year: '', reg_no: '', principal_name: '', website: '', alternate_phone: '',
  board: '', medium: '', upi_id: '', client_code: 'IMS-SCH-001',
};

function makeEmptyLicenseDraft() {
  return {
    id: null,
    client_code: generateClientCode(),
    license_key: generateLicenseKey('Pro'),
    school_name: '',
    city: '',
    reg_no: '',
    board: '',
    medium: '',
    upi_id: '',
    contact_name: '',
    contact_phone: '',
    contact_email: '',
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

  // Client onboarding modal/form
  const [editingLicense, setEditingLicense] = useState(null);
  const [handoverLicense, setHandoverLicense] = useState(null);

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

      if (isSupabaseConfigured) {
        try {
          const { data } = await supabase.from('school_settings').select('*').eq('id', 1).maybeSingle();
          if (data) setSchool((prev) => ({ ...prev, ...data }));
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
      setLoginEmail(cfg.dev_owner_email || '');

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
      const nextCfg = {
        ...devConfig,
        dev_passkey_hash: hash,
        dev_owner_email: setupEmail.trim().toLowerCase(),
        dev_support_name: setupName.trim() || 'Software Owner',
        dev_support_phone: setupPhone.trim(),
      };
      const saved = await saveDeveloperControls(nextCfg);
      const sess = setDeveloperSession({
        actor: nextCfg.dev_support_name,
        email: nextCfg.dev_owner_email,
      });
      await logDeveloperAudit('OWNER_CLAIMED', `Standalone Owner Panel initialized (${nextCfg.dev_owner_email || 'owner'})`, nextCfg.dev_support_name);
      setDevConfig(saved.config);
      setDraftConfig(saved.config);
      setSchemaReady(saved.schemaReady);
      setOwnerSession(sess);
      await loadAllOwnerData();
      showToast('Owner Panel activated! Welcome.');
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
    const expectedEmail = String(devConfig.dev_owner_email || '').trim().toLowerCase();
    if (expectedEmail && loginEmail.trim().toLowerCase() !== expectedEmail) {
      setAuthError('Owner email does not match registered owner account.');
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
        email: devConfig.dev_owner_email || loginEmail.trim(),
      });
      await logDeveloperAudit('OWNER_UNLOCK', 'Owner signed in to standalone /owner panel', sess.actor);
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
      else if (!res.schemaReady) showToast('Saved locally — run v5.4 SQL migration to sync across devices.', 'error');
      else showToast('Warning: ' + (res.error?.message || 'Save issue'), 'error');
    } finally {
      setSaving(false);
    }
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

  const handleSaveClientLicense = async (e) => {
    e.preventDefault();
    if (!editingLicense?.school_name?.trim()) return;
    setSaving(true);
    try {
      const isNew = !editingLicense.id;
      const res = await upsertSchoolLicense(editingLicense);
      const licRes = await loadSchoolLicenses();
      setLicenses(licRes.licenses);
      setLicensesTableReady(licRes.licensesTableReady);
      await logDeveloperAudit(
        isNew ? 'LICENSE_ISSUED' : 'LICENSE_UPDATED',
        `${isNew ? 'Issued' : 'Updated'} license ${res.license.license_key} for "${res.license.school_name}" (${res.license.plan})`,
        ownerSession?.actor || 'Owner'
      );
      setAuditLogs(await loadDeveloperAuditLogs(50));
      setEditingLicense(null);
      if (isNew) setHandoverLicense(res.license);
      showToast(res.savedToDb ? 'Client license saved to Supabase!' : 'Saved locally — run v5.4 SQL to sync globally.');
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
    await persistConfig(
      {
        ...draftConfig,
        client_code: lic.client_code,
        license_plan: lic.plan,
        license_status: lic.status,
        license_expiry: lic.expiry_date || '',
        enabled_modules: lic.enabled_modules || { ...DEFAULT_ENABLED_MODULES },
      },
      'INSTANCE_SYNCED',
      `Applied client "${lic.school_name}" (${lic.client_code}) license & modules to this portal`
    );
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
                ? 'Create your private Owner email & Master Password (8+ chars). Schools never see this route and cannot use their passwords here.'
                : 'Private vendor portal for issuing school licenses, controlling modules, branding, and zero-loss backups.'}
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
                    type="email"
                    placeholder="Owner Email"
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-400"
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
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">Owner Email / ID</label>
                  <input
                    type="email"
                    placeholder="owner@yourdomain.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-400"
                    required={Boolean(devConfig.dev_owner_email)}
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

  return (
    <div className="min-h-screen cream-canvas text-ink font-sans">
      <SystemResetModal
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        adminEmail={devConfig.dev_owner_email || ''}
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
            : 'bg-[#0E1F1C] text-white border-teal-400/35'
        }`}>
          {toast.msg}
        </div>
      )}

      {/* Handover Kit Modal */}
      {handoverLicense && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setHandoverLicense(null)}
        >
          <div
            className="editorial-panel rounded-2xl max-w-lg w-full overflow-hidden shadow-elevated animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0E1F1C] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sparkles size={18} className="text-teal-300" />
                <div>
                  <h3 className="text-sm font-bold">License Ready — Share Handover Kit</h3>
                  <p className="text-[11px] text-slate-300/80">{handoverLicense.school_name}</p>
                </div>
              </div>
              <button type="button" onClick={() => setHandoverLicense(null)} className="text-xs text-slate-300 hover:text-white">Close</button>
            </div>
            <div className="p-5 space-y-4">
              <div className="rounded-xl bg-surface-muted border border-line-subtle p-3.5 font-mono text-xs space-y-1">
                <p>Client Code: <strong className="text-ink">{handoverLicense.client_code}</strong></p>
                <p>License Key: <strong className="text-accent">{handoverLicense.license_key}</strong></p>
                <p>Plan / Expiry: <strong>{handoverLicense.plan}</strong> · {handoverLicense.expiry_date || 'Perpetual'}</p>
              </div>
              <pre className="rounded-xl bg-surface-muted border border-line-subtle p-3.5 text-[11px] whitespace-pre-wrap font-sans text-ink-secondary max-h-52 overflow-y-auto">
                {buildHandoverMessage({
                  license: handoverLicense,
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
                <span className="font-bold text-sm tracking-tight">i MS Owner Command Panel</span>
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

        {(!schemaReady || !licensesTableReady) && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className="text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-950">
                <p className="font-bold">Run One-Time Safe SQL Migration (v5.4.0)</p>
                <p className="text-amber-900/80 mt-0.5">
                  Paste <code className="font-mono font-semibold">supabase_v5.4_saas_owner_licensing.sql</code> in Supabase SQL Editor to sync all client licenses &amp; activation keys across devices. Zero data loss!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => copyText(DEVELOPER_SQL_MIGRATION, 'sql', 'v5.4 Safe SQL copied!')}
              className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition"
            >
              {copiedId === 'sql' ? <Check size={14} /> : <Copy size={14} />}
              {copiedId === 'sql' ? 'Copied!' : 'Copy v5.4 SQL'}
            </button>
          </div>
        )}

        {/* ================= OVERVIEW TAB ================= */}
        {tab === 'overview' && (
          <div className="space-y-5 animate-fade-in">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="editorial-panel rounded-2xl p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Sold Client Schools</p>
                <p className="text-2xl font-bold text-ink mt-1 tabular-nums">{licenses.length}</p>
                <p className="text-[11px] text-ink-secondary mt-0.5">{activeClients} active · {pendingClients} pending</p>
              </div>
              <div className="editorial-panel rounded-2xl p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Total License Value</p>
                <p className="text-2xl font-bold text-ink mt-1 tabular-nums">₹{totalSales.toLocaleString('en-IN')}</p>
                <p className="text-[11px] text-ink-secondary mt-0.5">Across registered schools</p>
              </div>
              <div className="editorial-panel rounded-2xl p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">This Portal Status</p>
                <p className="text-xl font-bold text-accent mt-1 capitalize">{effectiveStatus.replace('_', ' ')}</p>
                <p className="text-[11px] font-mono text-ink-secondary mt-0.5">{devConfig.client_code} · {devConfig.license_plan}</p>
              </div>
              <div className="editorial-panel rounded-2xl p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Live DB Records</p>
                <p className="text-2xl font-bold text-ink mt-1 tabular-nums">{totalDbRows.toLocaleString('en-IN')}</p>
                <p className="text-[11px] text-ink-secondary mt-0.5">{BACKUP_TABLES.length} tables monitored</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="editorial-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-ink">Quick Sell &amp; Onboard Flow</h2>
                  <ol className="text-xs text-ink-secondary space-y-1.5 mt-2 list-decimal list-inside">
                    <li>Click <strong>Onboard New School</strong> to generate a unique <strong>License Key</strong>.</li>
                    <li>Send the auto-generated <strong>WhatsApp Handover Kit</strong> containing the <code>/activate?key=...</code> link.</li>
                    <li>School activates in 1 minute &amp; signs in with their separate <strong>School Admin</strong> credentials.</li>
                  </ol>
                </div>
                <button
                  type="button"
                  onClick={() => { setTab('clients'); setEditingLicense(makeEmptyLicenseDraft()); }}
                  className="btn-primary py-2.5 text-xs flex items-center justify-center gap-1.5"
                >
                  <Plus size={14} /> Onboard New School Client
                </button>
              </div>

              <div className="editorial-panel rounded-2xl p-5">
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
                    <div key={t.name} className="rounded-lg bg-surface-muted border border-line-subtle px-2.5 py-2 flex justify-between items-center text-[11px]">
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
        )}

        {/* ================= CLIENTS & LICENSE KEYS TAB ================= */}
        {tab === 'clients' && (
          <div className="space-y-5 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-ink">Client Schools &amp; License Keys</h1>
                <p className="text-xs text-ink-muted mt-0.5">
                  Issue activation keys when selling to a new school, send handover kits via WhatsApp, renew, or suspend anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLicense(makeEmptyLicenseDraft())}
                className="btn-primary px-4 py-2.5 text-xs inline-flex items-center gap-1.5"
              >
                <Plus size={15} /> Onboard New School
              </button>
            </div>

            {editingLicense && (
              <form onSubmit={handleSaveClientLicense} className="editorial-panel rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line-subtle">
                  <h2 className="text-base font-bold text-ink">
                    {editingLicense.id ? 'Edit School License' : 'Issue New School License & Activation Key'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingLicense((p) => ({ ...p, license_key: generateLicenseKey(p.plan) }))}
                    className="btn-outline-forest px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                  >
                    <RefreshCw size={12} /> Regenerate Key
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Client Code</label>
                    <input
                      type="text"
                      value={editingLicense.client_code}
                      onChange={(e) => setEditingLicense({ ...editingLicense, client_code: e.target.value.toUpperCase() })}
                      className="input-editorial font-mono font-bold"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Generated License Key</label>
                    <input
                      type="text"
                      value={editingLicense.license_key}
                      onChange={(e) => setEditingLicense({ ...editingLicense, license_key: e.target.value.toUpperCase() })}
                      className="input-editorial font-mono font-bold text-accent tracking-wider"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School Name *</label>
                    <input
                      type="text"
                      value={editingLicense.school_name}
                      onChange={(e) => setEditingLicense({ ...editingLicense, school_name: e.target.value })}
                      placeholder="e.g. Greenfield Public School"
                      className="input-editorial font-semibold"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">City / Address</label>
                    <input
                      type="text"
                      value={editingLicense.city}
                      onChange={(e) => setEditingLicense({ ...editingLicense, city: e.target.value })}
                      className="input-editorial"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Board / Medium</label>
                    <input
                      type="text"
                      placeholder="e.g. WBBSE / CBSE"
                      value={editingLicense.board}
                      onChange={(e) => setEditingLicense({ ...editingLicense, board: e.target.value })}
                      className="input-editorial"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Contact Person</label>
                    <input
                      type="text"
                      value={editingLicense.contact_name}
                      onChange={(e) => setEditingLicense({ ...editingLicense, contact_name: e.target.value })}
                      className="input-editorial"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">WhatsApp / Phone</label>
                    <input
                      type="tel"
                      value={editingLicense.contact_phone}
                      onChange={(e) => setEditingLicense({ ...editingLicense, contact_phone: e.target.value })}
                      className="input-editorial font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School UPI ID (Locked)</label>
                    <input
                      type="text"
                      placeholder="school@okaxis"
                      value={editingLicense.upi_id}
                      onChange={(e) => setEditingLicense({ ...editingLicense, upi_id: e.target.value })}
                      className="input-editorial font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Plan</label>
                    <select
                      value={editingLicense.plan}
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
                      value={editingLicense.price}
                      onChange={(e) => setEditingLicense({ ...editingLicense, price: e.target.value })}
                      placeholder="e.g. 15000"
                      className="input-editorial"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Validity / Expiry</label>
                    <div className="flex gap-1.5">
                      <input
                        type="date"
                        value={editingLicense.expiry_date || ''}
                        onChange={(e) => setEditingLicense({ ...editingLicense, expiry_date: e.target.value })}
                        className="input-editorial flex-1"
                      />
                      <button type="button" onClick={() => setEditingLicense({ ...editingLicense, expiry_date: addDaysIso(30) })} className="btn-outline-forest px-2 text-[10px]">+30d</button>
                      <button type="button" onClick={() => setEditingLicense({ ...editingLicense, expiry_date: addDaysIso(365) })} className="btn-outline-forest px-2 text-[10px]">+1y</button>
                    </div>
                  </div>
                  <div className="md:col-span-3">
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Notes / Separate School Supabase URL</label>
                    <input
                      type="text"
                      value={editingLicense.notes}
                      onChange={(e) => setEditingLicense({ ...editingLicense, notes: e.target.value })}
                      placeholder="Deployment URL, school admin email, payment terms..."
                      className="input-editorial"
                    />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold text-ink mb-2">Modules Included in This School&apos;s Package</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {DEVELOPER_MODULE_CATALOG.map((m) => {
                      const on = editingLicense.enabled_modules?.[m.key] !== false;
                      return (
                        <label
                          key={m.key}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition ${
                            on ? 'bg-accent-soft border-accent/30 text-ink font-medium' : 'bg-surface-muted border-line-subtle text-ink-muted'
                          }`}
                        >
                          <span className="truncate">{m.label}</span>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() =>
                              setEditingLicense({
                                ...editingLicense,
                                enabled_modules: { ...editingLicense.enabled_modules, [m.key]: !on },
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
                  <button type="button" onClick={() => setEditingLicense(null)} className="btn-outline-forest px-4 py-2 text-xs">Cancel</button>
                  <button type="submit" disabled={saving} className="btn-primary px-5 py-2 text-xs inline-flex items-center gap-1.5">
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    {editingLicense.id ? 'Save License' : 'Issue License & Get Handover Kit'}
                  </button>
                </div>
              </form>
            )}

            {licenses.length === 0 ? (
              <div className="editorial-panel rounded-2xl p-12 text-center">
                <KeyRound size={32} className="mx-auto text-ink-muted mb-2" />
                <p className="text-sm font-bold text-ink">No client licenses issued yet</p>
                <p className="text-xs text-ink-muted mt-1 max-w-md mx-auto">
                  Click &quot;Onboard New School&quot; to generate a unique activation key and ready-to-send WhatsApp handover kit.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {licenses.map((lic) => (
                  <div key={lic.license_key} className="editorial-panel rounded-2xl p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-ink">{lic.school_name}</h3>
                        <p className="text-[11px] font-mono text-ink-muted">
                          {lic.client_code}{lic.city ? ` · ${lic.city}` : ''}
                        </p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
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
                      <button
                        type="button"
                        onClick={() => copyText(lic.license_key, lic.license_key, 'License Key copied!')}
                        className="text-ink-muted hover:text-accent p-1 shrink-0"
                        title="Copy key"
                      >
                        {copiedId === lic.license_key ? <Check size={14} /> : <Copy size={14} />}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-ink-secondary">
                      <p className="flex items-center gap-1.5"><PhoneCall size={12} className="text-accent" /> {lic.contact_phone || 'No phone'}</p>
                      <p className="flex items-center gap-1.5"><Clock size={12} className="text-accent" /> {lic.expiry_date || 'Perpetual'}</p>
                      <p>Price: <strong className="text-ink">₹{Number(lic.price || 0).toLocaleString('en-IN')}</strong></p>
                      <p>Activations: <strong className="text-ink">{lic.activation_count || 0}</strong></p>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-3 border-t border-line-subtle">
                      <button
                        type="button"
                        onClick={() => setHandoverLicense(lic)}
                        className="btn-primary px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                      >
                        <MessageCircle size={12} /> Handover Kit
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
                        Apply Here
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingLicense({ ...lic })}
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
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= THIS SCHOOL REGISTRATION TAB ================= */}
        {tab === 'registration' && (
          <form onSubmit={handleSaveThisSchool} className="editorial-panel rounded-2xl p-6 sm:p-8 space-y-5 animate-fade-in">
            <div className="pb-3 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-lg font-bold text-ink">This Portal&apos;s Official School Registration</h1>
                <p className="text-xs text-ink-muted">Strictly read-only for the school. Only this Owner Panel can modify these fields.</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-accent-soft text-accent-text text-[11px] font-semibold inline-flex items-center gap-1">
                <Lock size={12} /> Owner Locked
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

        {/* ================= LICENSE & MODULES TAB ================= */}
        {tab === 'license' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              persistConfig(
                draftConfig,
                'LICENSE_UPDATED',
                `Portal license: ${draftConfig.license_plan} · ${draftConfig.license_status}${draftConfig.maintenance_mode ? ' · Maintenance ON' : ''}`
              );
            }}
            className="space-y-5 animate-fade-in"
          >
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
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-ink">Licensed Modules (This Portal)</h2>
                <button
                  type="button"
                  onClick={() => setDraftConfig({ ...draftConfig, enabled_modules: { ...DEFAULT_ENABLED_MODULES } })}
                  className="btn-outline-forest px-3 py-1.5 text-[11px]"
                >
                  Enable All
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {DEVELOPER_MODULE_CATALOG.map((m) => {
                  const enabled = draftConfig.enabled_modules?.[m.key] !== false;
                  return (
                    <label
                      key={m.key}
                      className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                        enabled ? 'bg-accent-soft/60 border-accent/30' : 'bg-surface-muted border-line-subtle opacity-75'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-ink">{m.label}</p>
                        <p className="text-[11px] text-ink-muted">{m.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => setDraftConfig({
                          ...draftConfig,
                          enabled_modules: { ...draftConfig.enabled_modules, [m.key]: !enabled },
                        })}
                        className="mt-0.5 w-4 h-4 accent-[#0D6E5E]"
                      />
                    </label>
                  );
                })}
              </div>
              <button type="submit" disabled={saving} className="btn-primary w-full py-3.5 text-sm inline-flex items-center justify-center gap-2">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                Save License &amp; Module Settings
              </button>
            </div>
          </form>
        )}

        {/* ================= BACKUP & SECURITY TAB ================= */}
        {tab === 'backup' && (
          <div className="space-y-5 animate-fade-in">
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
                  <label className="text-xs font-semibold text-ink-secondary block">Owner Email / ID</label>
                  <div className="flex gap-2">
                    <input type="email" value={draftConfig.dev_owner_email || ''} onChange={(e) => setDraftConfig({ ...draftConfig, dev_owner_email: e.target.value.toLowerCase() })} className="input-editorial flex-1" />
                    <button type="button" onClick={() => persistConfig(draftConfig, 'OWNER_EMAIL_UPDATED', 'Updated Owner Email')} className="btn-outline-forest px-4 text-xs">Save</button>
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
