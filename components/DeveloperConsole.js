'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Terminal, ShieldCheck, Building2, Sliders, Users, Database,
  Lock, Save, Loader2, Download, Upload, Copy, Check, AlertTriangle,
  CheckCircle2, Plus, Trash2, Edit, RotateCcw, KeyRound, Activity,
  RefreshCw, PhoneCall, Mail, Clock, FileJson,
} from 'lucide-react';
import { normalizeImageUrl, isGoogleDriveUrl, handleImgError } from '../lib/imageUrl';
import {
  LICENSE_PLANS,
  LICENSE_STATUS_OPTIONS,
  DEVELOPER_MODULE_CATALOG,
  BACKUP_TABLES,
  DEVELOPER_SQL_MIGRATION,
  saveDeveloperControls,
  loadDeveloperAuditLogs,
  fetchDatabaseHealthCounts,
  exportFullBackupJson,
  restoreBackupSafeUpsert,
  hashPasskey,
  logDeveloperAudit,
  getEffectiveLicenseStatus,
} from '../lib/developerControl';

const SUB_TABS = [
  { id: 'overview', label: 'Overview & Safety', icon: Activity },
  { id: 'registration', label: 'School Registration', icon: Building2 },
  { id: 'license', label: 'License & Modules', icon: Sliders },
  { id: 'clients', label: 'Clients Registry', icon: Users },
  { id: 'backup', label: 'Backup & Security', icon: Database },
];

const EMPTY_CLIENT = {
  id: '',
  school_name: '',
  client_code: '',
  city: '',
  contact_name: '',
  contact_phone: '',
  plan: 'Pro',
  price: '',
  renewal_date: '',
  status: 'active',
  notes: '',
};

export default function DeveloperConsole({
  school,
  setSchool,
  onSaveSchoolByDeveloper,
  devConfig,
  setDevConfig,
  schemaReady,
  setSchemaReady,
  onLockDeveloper,
  onOpenResetModal,
  showToast,
  developerSession,
}) {
  const [subTab, setSubTab] = useState('overview');
  const [savingConfig, setSavingConfig] = useState(false);
  const [savingSchool, setSavingSchool] = useState(false);
  const [healthCounts, setHealthCounts] = useState({});
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [copiedSql, setCopiedSql] = useState(false);

  // Backup / Restore states
  const [isExporting, setIsExporting] = useState(false);
  const [restorePreview, setRestorePreview] = useState(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const restoreInputRef = useRef(null);

  // Local editable copy of developer controls
  const [draftConfig, setDraftConfig] = useState(devConfig);
  const [newPasskey, setNewPasskey] = useState('');
  const [confirmPasskey, setConfirmPasskey] = useState('');

  // Multi-school client registry modal/inline form
  const [editingClient, setEditingClient] = useState(null);

  useEffect(() => {
    setDraftConfig(devConfig);
  }, [devConfig]);

  const refreshDiagnostics = async () => {
    setLoadingHealth(true);
    const [counts, logs] = await Promise.all([
      fetchDatabaseHealthCounts(),
      loadDeveloperAuditLogs(40),
    ]);
    setHealthCounts(counts);
    setAuditLogs(logs);
    setLoadingHealth(false);
  };

  useEffect(() => {
    refreshDiagnostics();
  }, []);

  const actorName = developerSession?.actor || devConfig?.dev_support_name || 'Developer';
  const effectiveStatus = getEffectiveLicenseStatus(devConfig);

  const totalDbRows = Object.values(healthCounts).reduce(
    (sum, v) => sum + (typeof v === 'number' ? v : 0),
    0
  );

  const persistConfig = async (next, auditAction, auditSummary) => {
    setSavingConfig(true);
    try {
      const res = await saveDeveloperControls(next);
      setDevConfig(res.config);
      setDraftConfig(res.config);
      setSchemaReady(res.schemaReady);
      if (auditAction) {
        await logDeveloperAudit(auditAction, auditSummary, actorName);
        const logs = await loadDeveloperAuditLogs(40);
        setAuditLogs(logs);
      }
      if (res.savedToDb) {
        showToast('Developer settings saved to Supabase!');
      } else if (!res.schemaReady) {
        showToast('Saved locally — run SQL migration to sync permanently to Supabase.', 'error');
      } else {
        showToast('Save warning: ' + (res.error?.message || 'Unknown error'), 'error');
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveSchoolRegistration = async (e) => {
    e.preventDefault();
    setSavingSchool(true);
    try {
      const ok = await onSaveSchoolByDeveloper(school);
      if (ok) {
        await persistConfig(
          { ...draftConfig, client_code: school.client_code || draftConfig.client_code },
          'SCHOOL_REGISTERED',
          `Updated registration for "${school.school_name || 'Unnamed School'}" (${school.client_code || draftConfig.client_code})`
        );
      }
    } finally {
      setSavingSchool(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(DEVELOPER_SQL_MIGRATION);
      setCopiedSql(true);
      showToast('SQL migration copied! Paste in Supabase SQL Editor.');
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      showToast('Copy failed — download supabase_v5.3_developer_control.sql from repo.', 'error');
    }
  };

  const handleToggleModule = (modKey) => {
    setDraftConfig((prev) => ({
      ...prev,
      enabled_modules: {
        ...prev.enabled_modules,
        [modKey]: !prev.enabled_modules?.[modKey],
      },
    }));
  };

  const handleSaveLicenseAndModules = async (e) => {
    e.preventDefault();
    const enabledCount = DEVELOPER_MODULE_CATALOG.filter((m) => draftConfig.enabled_modules?.[m.key] !== false).length;
    await persistConfig(
      draftConfig,
      'LICENSE_UPDATED',
      `Plan: ${draftConfig.license_plan} · Status: ${draftConfig.license_status} · Modules: ${enabledCount}/${DEVELOPER_MODULE_CATALOG.length}${draftConfig.maintenance_mode ? ' · Maintenance ON' : ''}`
    );
  };

  const handleSaveClient = async (e) => {
    e.preventDefault();
    if (!editingClient?.school_name?.trim()) return;
    const list = Array.isArray(draftConfig.registered_schools) ? [...draftConfig.registered_schools] : [];
    const entry = {
      ...editingClient,
      id: editingClient.id || `cli_${Date.now()}`,
      updated_at: new Date().toISOString(),
    };
    const idx = list.findIndex((c) => c.id === entry.id);
    if (idx >= 0) list[idx] = entry;
    else list.unshift(entry);
    setEditingClient(null);
    await persistConfig(
      { ...draftConfig, registered_schools: list },
      idx >= 0 ? 'CLIENT_UPDATED' : 'CLIENT_ADDED',
      `${idx >= 0 ? 'Updated' : 'Registered'} client school "${entry.school_name}" (${entry.plan})`
    );
  };

  const handleDeleteClient = async (client) => {
    const list = (draftConfig.registered_schools || []).filter((c) => c.id !== client.id);
    await persistConfig(
      { ...draftConfig, registered_schools: list },
      'CLIENT_REMOVED',
      `Removed client registry entry "${client.school_name}" (no DB tables touched)`
    );
  };

  const handleExportBackup = async () => {
    setIsExporting(true);
    try {
      const res = await exportFullBackupJson({
        schoolName: school.school_name || 'i-MS-School',
        actor: actorName,
        devConfig: draftConfig,
      });
      setDevConfig((prev) => ({
        ...prev,
        last_backup_at: res.exportedAt,
        last_backup_summary: { total_records: res.totalRecords, counts: res.counts, filename: res.filename },
      }));
      const logs = await loadDeveloperAuditLogs(40);
      setAuditLogs(logs);
      showToast(`Backup downloaded: ${res.totalRecords} records (${res.filename})`);
    } catch (err) {
      showToast('Backup failed: ' + (err?.message || 'Unknown error'), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSelectRestoreFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed.format !== 'ims-erp-backup-v1' || !parsed.tables) {
          showToast('Invalid backup file! Choose an i MS ERP .json backup.', 'error');
          return;
        }
        setRestorePreview({ filename: file.name, data: parsed });
      } catch {
        showToast('Could not read JSON file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!restorePreview?.data) return;
    setIsRestoring(true);
    try {
      const res = await restoreBackupSafeUpsert(restorePreview.data, actorName);
      setRestorePreview(null);
      await refreshDiagnostics();
      if (res.errors.length > 0) {
        showToast(`Restored ${res.totalRestored} rows (${res.errors.length} warnings).`, 'error');
      } else {
        showToast(`Safe upsert complete! ${res.totalRestored} records restored with zero deletions.`);
      }
    } catch (err) {
      showToast('Restore failed: ' + (err?.message || 'Unknown error'), 'error');
    } finally {
      setIsRestoring(false);
    }
  };

  const handleUpdatePasskey = async (e) => {
    e.preventDefault();
    if (newPasskey.trim().length < 6) {
      showToast('Master Passkey must be at least 6 characters.', 'error');
      return;
    }
    if (newPasskey.trim() !== confirmPasskey.trim()) {
      showToast('Passkeys do not match.', 'error');
      return;
    }
    const nextHash = await hashPasskey(newPasskey.trim());
    setNewPasskey('');
    setConfirmPasskey('');
    await persistConfig(
      { ...draftConfig, dev_passkey_hash: nextHash },
      'PASSKEY_ROTATED',
      'Developer Master Passkey was updated'
    );
  };

  const formatBackupAge = (iso) => {
    if (!iso) return 'Never';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Unknown';
    const mins = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
    if (mins < 2) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 48) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Executive Deep Pine Banner */}
      <div className="rounded-2xl bg-[#0E1F1C] text-white p-5 sm:p-6 border border-teal-500/25 shadow-elevated flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
            <Terminal size={22} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">Developer Control Center</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                effectiveStatus === 'active'
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                  : effectiveStatus === 'read_only'
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                    : 'bg-rose-500/20 text-rose-200 border-rose-400/30'
              }`}>
                {effectiveStatus.replace('_', ' ')}
              </span>
            </div>
            <p className="text-xs text-slate-300/80 mt-1">
              Exclusive owner controls for school registration, licensing, feature flags, backups &amp; data safety. School admins cannot modify these settings.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportBackup}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-60"
          >
            {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            <span>Quick Backup</span>
          </button>
          <button
            type="button"
            onClick={onLockDeveloper}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Lock size={14} />
            <span>Lock Dev Mode</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
        {SUB_TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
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

      {/* ================= 1. OVERVIEW & DATA SAFETY ================= */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          {!schemaReady && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle size={20} className="text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-amber-950">Run Safe SQL Migration Once in Supabase</h3>
                  <p className="text-xs text-amber-900/80 mt-0.5">
                    Creates <code className="font-mono font-semibold">developer_controls</code> &amp; <code className="font-mono font-semibold">developer_audit_logs</code> tables with <strong>zero data deletion</strong>. Until then settings save only in this browser.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopySql}
                className="px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition"
              >
                {copiedSql ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedSql ? 'Copied SQL!' : 'Copy Safe SQL'}</span>
              </button>
            </div>
          )}

          {/* Metric Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="editorial-panel rounded-2xl p-4">
              <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Client &amp; Plan</p>
              <p className="text-xl font-bold text-ink mt-1">{devConfig.license_plan || 'Pro'}</p>
              <p className="text-[11px] text-ink-secondary font-mono mt-0.5">{devConfig.client_code || 'IMS-SCH-001'}</p>
            </div>
            <div className="editorial-panel rounded-2xl p-4">
              <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Total DB Records</p>
              <p className="text-xl font-bold text-ink mt-1 tabular-nums">{totalDbRows.toLocaleString('en-IN')}</p>
              <p className="text-[11px] text-ink-secondary mt-0.5">Across {BACKUP_TABLES.length} live tables</p>
            </div>
            <div className="editorial-panel rounded-2xl p-4">
              <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Last Backup</p>
              <p className="text-xl font-bold text-ink mt-1">{formatBackupAge(devConfig.last_backup_at)}</p>
              <p className="text-[11px] text-ink-secondary mt-0.5">
                {devConfig.last_backup_summary?.total_records != null
                  ? `${devConfig.last_backup_summary.total_records} records saved`
                  : 'Download first snapshot'}
              </p>
            </div>
            <div className="editorial-panel rounded-2xl p-4">
              <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Enabled Modules</p>
              <p className="text-xl font-bold text-ink mt-1 tabular-nums">
                {DEVELOPER_MODULE_CATALOG.filter((m) => devConfig.enabled_modules?.[m.key] !== false).length} / {DEVELOPER_MODULE_CATALOG.length}
              </p>
              <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                {devConfig.maintenance_mode ? 'Maintenance Active' : 'School Portal Live'}
              </p>
            </div>
          </div>

          {/* Live Table Row Counts */}
          <div className="editorial-panel rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-ink">Live Database Health</h2>
                <p className="text-xs text-ink-muted mt-0.5">Real-time row count across every school table — confirms zero missing data.</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="btn-outline-forest px-3.5 py-2 text-xs flex items-center gap-1.5"
                >
                  {copiedSql ? <Check size={13} /> : <Copy size={13} />} Copy Migration SQL
                </button>
                <button
                  type="button"
                  onClick={refreshDiagnostics}
                  disabled={loadingHealth}
                  className="btn-outline-forest px-3.5 py-2 text-xs flex items-center gap-1.5"
                >
                  <RefreshCw size={13} className={loadingHealth ? 'animate-spin' : ''} /> Refresh
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {BACKUP_TABLES.map((t) => {
                const count = healthCounts[t.name];
                return (
                  <div
                    key={t.name}
                    className="rounded-xl bg-surface-muted border border-line-subtle p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink truncate">{t.label}</p>
                      <p className="text-[10px] font-mono text-ink-muted truncate">{t.name}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-lg text-xs font-bold tabular-nums shrink-0 ${
                      count === null || count === undefined
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-accent-soft text-accent-text'
                    }`}>
                      {typeof count === 'number' ? count : loadingHealth ? '...' : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ownership Separation Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="editorial-panel rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck size={17} className="text-accent" />
                <h3 className="text-sm font-bold text-ink">Developer-Only (Locked from School)</h3>
              </div>
              <ul className="space-y-1.5 text-xs text-ink-secondary">
                <li>• School Registration, Name, Logo, Banner, Board &amp; Reg No.</li>
                <li>• Official UPI ID, Contact Details &amp; Branding</li>
                <li>• License Plan, Expiry Date, Read-Only / Suspend Lock</li>
                <li>• Module Enable/Disable Toggles &amp; Maintenance Mode</li>
                <li>• Full JSON Backup, Safe Upsert Restore &amp; System Reset</li>
              </ul>
            </div>
            <div className="editorial-panel rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <Users size={17} className="text-accent" />
                <h3 className="text-sm font-bold text-ink">School Management (Admin &amp; Staff)</h3>
              </div>
              <ul className="space-y-1.5 text-xs text-ink-secondary">
                <li>• Student Admission, Edit, Promotion, Alumni &amp; TC</li>
                <li>• Daily Attendance, Barcode Scan &amp; Monthly Register</li>
                <li>• Mark Entry, Marksheets, Admit Cards &amp; PVC ID Cards</li>
                <li>• ERP Fee Billing, Receipts, Dues &amp; UPI Verification</li>
                <li>• Staff Directory, Salaries, Permissions, Notices &amp; Classes</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ================= 2. SCHOOL REGISTRATION & BRANDING ================= */}
      {subTab === 'registration' && (
        <div className="editorial-panel rounded-2xl p-6 sm:p-8">
          <div className="mb-6 pb-4 border-b border-line-subtle flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-ink">Official School Registration &amp; White-Label Branding</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                These fields are strictly locked as read-only for School Admin &amp; Staff. Only you can modify them here.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent-soft text-accent-text text-[11px] font-semibold">
              <Lock size={12} /> Developer Locked
            </span>
          </div>

          <form onSubmit={handleSaveSchoolRegistration} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Client / License Code</label>
                <input
                  type="text"
                  value={draftConfig.client_code || ''}
                  onChange={(e) => {
                    setDraftConfig({ ...draftConfig, client_code: e.target.value });
                    setSchool({ ...school, client_code: e.target.value });
                  }}
                  placeholder="IMS-SCH-001"
                  className="input-editorial font-mono font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">School Name *</label>
                <input
                  type="text"
                  value={school.school_name || ''}
                  onChange={(e) => setSchool({ ...school, school_name: e.target.value })}
                  className="input-editorial font-bold"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Govt. Registration / Affiliation No.</label>
                <input
                  type="text"
                  value={school.reg_no || ''}
                  onChange={(e) => setSchool({ ...school, reg_no: e.target.value })}
                  className="input-editorial"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Education Board</label>
                <input
                  type="text"
                  value={school.board || ''}
                  onChange={(e) => setSchool({ ...school, board: e.target.value })}
                  placeholder="e.g. WBBSE / CBSE / ICSE"
                  className="input-editorial"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Medium</label>
                <select
                  value={school.medium || ''}
                  onChange={(e) => setSchool({ ...school, medium: e.target.value })}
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
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Established Year</label>
                <input
                  type="text"
                  value={school.estd_year || ''}
                  onChange={(e) => setSchool({ ...school, estd_year: e.target.value })}
                  className="input-editorial"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Principal / Headmaster</label>
                <input
                  type="text"
                  value={school.principal_name || ''}
                  onChange={(e) => setSchool({ ...school, principal_name: e.target.value })}
                  className="input-editorial"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Primary Phone</label>
                <input
                  type="text"
                  value={school.phone || ''}
                  onChange={(e) => setSchool({ ...school, phone: e.target.value })}
                  className="input-editorial font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Alternate / WhatsApp</label>
                <input
                  type="text"
                  value={school.alternate_phone || ''}
                  onChange={(e) => setSchool({ ...school, alternate_phone: e.target.value })}
                  className="input-editorial font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Official Email</label>
                <input
                  type="email"
                  value={school.email || ''}
                  onChange={(e) => setSchool({ ...school, email: e.target.value })}
                  className="input-editorial"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Website URL</label>
                <input
                  type="url"
                  value={school.website || ''}
                  onChange={(e) => setSchool({ ...school, website: e.target.value })}
                  className="input-editorial"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">School UPI ID (Locked Technical Field)</label>
                <input
                  type="text"
                  value={school.upi_id || ''}
                  onChange={(e) => setSchool({ ...school, upi_id: e.target.value })}
                  placeholder="schoolname@okaxis"
                  className="input-editorial font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1 flex items-center justify-between">
                  <span>Logo URL (Google Drive / Direct)</span>
                  {isGoogleDriveUrl(school.logo_url) && (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Drive Ready</span>
                  )}
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={school.logo_url || ''}
                    onChange={(e) => setSchool({ ...school, logo_url: e.target.value })}
                    placeholder="Paste logo URL..."
                    className="input-editorial flex-1"
                  />
                  {school.logo_url && (
                    <img
                      src={normalizeImageUrl(school.logo_url, 400)}
                      referrerPolicy="no-referrer"
                      onError={handleImgError(school.logo_url, false)}
                      alt="Logo"
                      className="w-10 h-10 rounded-xl bg-white p-1 object-contain border border-line-subtle shrink-0"
                    />
                  )}
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1 flex items-center justify-between">
                  <span>Cover Banner URL (Google Drive / Direct)</span>
                  {isGoogleDriveUrl(school.cover_url) && (
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Drive Ready</span>
                  )}
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={school.cover_url || ''}
                    onChange={(e) => setSchool({ ...school, cover_url: e.target.value })}
                    placeholder="Paste cover image URL..."
                    className="input-editorial flex-1"
                  />
                  {school.cover_url && (
                    <img
                      src={normalizeImageUrl(school.cover_url, 600)}
                      referrerPolicy="no-referrer"
                      onError={handleImgError(school.cover_url, false)}
                      alt="Cover"
                      className="w-14 h-10 rounded-xl object-cover border border-line-subtle shrink-0"
                    />
                  )}
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Full Postal Address</label>
                <textarea
                  rows={3}
                  value={school.address || ''}
                  onChange={(e) => setSchool({ ...school, address: e.target.value })}
                  className="input-editorial resize-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSchool || savingConfig}
              className="btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2"
            >
              {savingSchool || savingConfig ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
              <span>Save Official School Registration</span>
            </button>
          </form>
        </div>
      )}

      {/* ================= 3. LICENSE, MODULES & MAINTENANCE ================= */}
      {subTab === 'license' && (
        <form onSubmit={handleSaveLicenseAndModules} className="space-y-5">
          <div className="editorial-panel rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-ink">License &amp; Subscription Control</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Suspending or setting Read-Only pauses access cleanly — <strong>zero school data is ever deleted</strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">License Plan</label>
                <select
                  value={draftConfig.license_plan || 'Pro'}
                  onChange={(e) => setDraftConfig({ ...draftConfig, license_plan: e.target.value })}
                  className="input-editorial font-semibold"
                >
                  {LICENSE_PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">License Status</label>
                <select
                  value={draftConfig.license_status || 'active'}
                  onChange={(e) => setDraftConfig({ ...draftConfig, license_status: e.target.value })}
                  className="input-editorial font-semibold"
                >
                  {LICENSE_STATUS_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Expiry Date (Optional)</label>
                <input
                  type="date"
                  value={draftConfig.license_expiry || ''}
                  onChange={(e) => setDraftConfig({ ...draftConfig, license_expiry: e.target.value })}
                  className="input-editorial"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Support Name (Shown to School)</label>
                <input
                  type="text"
                  value={draftConfig.dev_support_name || ''}
                  onChange={(e) => setDraftConfig({ ...draftConfig, dev_support_name: e.target.value })}
                  placeholder="e.g. Saifur Tech Solutions"
                  className="input-editorial"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Support Phone / WhatsApp</label>
                <input
                  type="tel"
                  value={draftConfig.dev_support_phone || ''}
                  onChange={(e) => setDraftConfig({ ...draftConfig, dev_support_phone: e.target.value })}
                  placeholder="9876543210"
                  className="input-editorial font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Support Email</label>
                <input
                  type="email"
                  value={draftConfig.dev_support_email || ''}
                  onChange={(e) => setDraftConfig({ ...draftConfig, dev_support_email: e.target.value })}
                  placeholder="support@yourdomain.com"
                  className="input-editorial"
                />
              </div>
            </div>

            <div className="rounded-xl bg-surface-muted border border-line-subtle p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-ink">Maintenance Mode</p>
                <p className="text-[11px] text-ink-muted">Shows a clean maintenance notice to school users while keeping Developer access open.</p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(draftConfig.maintenance_mode)}
                  onChange={(e) => setDraftConfig({ ...draftConfig, maintenance_mode: e.target.checked })}
                  className="w-4 h-4 accent-[#0D6E5E] rounded"
                />
                <span className="text-xs font-semibold text-ink">
                  {draftConfig.maintenance_mode ? 'ON' : 'OFF'}
                </span>
              </label>
            </div>

            {draftConfig.maintenance_mode && (
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Maintenance Message</label>
                <input
                  type="text"
                  value={draftConfig.maintenance_message || ''}
                  onChange={(e) => setDraftConfig({ ...draftConfig, maintenance_message: e.target.value })}
                  className="input-editorial"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-ink-secondary block mb-1">License / Renewal Note (Optional)</label>
              <input
                type="text"
                value={draftConfig.license_note || ''}
                onChange={(e) => setDraftConfig({ ...draftConfig, license_note: e.target.value })}
                placeholder="e.g. Annual AMC valid through March 2027"
                className="input-editorial"
              />
            </div>
          </div>

          <div className="editorial-panel rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-ink">Licensed Feature Modules</h2>
                <p className="text-xs text-ink-muted mt-0.5">Turn modules ON/OFF based on the package sold to the school. Disabled modules hide cleanly without deleting data.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const allOn = {};
                  DEVELOPER_MODULE_CATALOG.forEach((m) => { allOn[m.key] = true; });
                  setDraftConfig({ ...draftConfig, enabled_modules: allOn });
                }}
                className="btn-outline-forest px-3 py-1.5 text-[11px]"
              >
                Enable All
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DEVELOPER_MODULE_CATALOG.map((mod) => {
                const enabled = draftConfig.enabled_modules?.[mod.key] !== false;
                return (
                  <label
                    key={mod.key}
                    className={`flex items-start justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                      enabled
                        ? 'bg-accent-soft/60 border-accent/30'
                        : 'bg-surface-muted border-line-subtle opacity-75'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink">{mod.label}</p>
                      <p className="text-[11px] text-ink-muted mt-0.5">{mod.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => handleToggleModule(mod.key)}
                      className="mt-0.5 w-4 h-4 accent-[#0D6E5E] rounded shrink-0"
                    />
                  </label>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={savingConfig}
              className="btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2"
            >
              {savingConfig ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
              <span>Save License &amp; Module Controls</span>
            </button>
          </div>
        </form>
      )}

      {/* ================= 4. CLIENTS REGISTRY ================= */}
      {subTab === 'clients' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink">Sold Schools &amp; Clients Ledger</h2>
              <p className="text-xs text-ink-muted mt-0.5">Track every school installation, license fee, renewal date &amp; contact in one place.</p>
            </div>
            <button
              type="button"
              onClick={() => setEditingClient({ ...EMPTY_CLIENT })}
              className="btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5"
            >
              <Plus size={14} /> Register New School
            </button>
          </div>

          {editingClient && (
            <form onSubmit={handleSaveClient} className="editorial-panel rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-ink">
                {editingClient.id ? 'Edit Registered Client' : 'Register New Client School'}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <input
                  type="text"
                  placeholder="School Name *"
                  value={editingClient.school_name}
                  onChange={(e) => setEditingClient({ ...editingClient, school_name: e.target.value })}
                  className="input-editorial"
                  required
                />
                <input
                  type="text"
                  placeholder="Client Code (e.g. IMS-002)"
                  value={editingClient.client_code}
                  onChange={(e) => setEditingClient({ ...editingClient, client_code: e.target.value })}
                  className="input-editorial font-mono"
                />
                <input
                  type="text"
                  placeholder="City / District"
                  value={editingClient.city}
                  onChange={(e) => setEditingClient({ ...editingClient, city: e.target.value })}
                  className="input-editorial"
                />
                <input
                  type="text"
                  placeholder="Contact Person"
                  value={editingClient.contact_name}
                  onChange={(e) => setEditingClient({ ...editingClient, contact_name: e.target.value })}
                  className="input-editorial"
                />
                <input
                  type="tel"
                  placeholder="Phone / WhatsApp"
                  value={editingClient.contact_phone}
                  onChange={(e) => setEditingClient({ ...editingClient, contact_phone: e.target.value })}
                  className="input-editorial font-mono"
                />
                <select
                  value={editingClient.plan}
                  onChange={(e) => setEditingClient({ ...editingClient, plan: e.target.value })}
                  className="input-editorial"
                >
                  {LICENSE_PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <input
                  type="text"
                  placeholder="Sale / AMC Price (₹)"
                  value={editingClient.price}
                  onChange={(e) => setEditingClient({ ...editingClient, price: e.target.value })}
                  className="input-editorial"
                />
                <input
                  type="date"
                  value={editingClient.renewal_date}
                  onChange={(e) => setEditingClient({ ...editingClient, renewal_date: e.target.value })}
                  className="input-editorial"
                />
                <select
                  value={editingClient.status}
                  onChange={(e) => setEditingClient({ ...editingClient, status: e.target.value })}
                  className="input-editorial"
                >
                  <option value="active">Active</option>
                  <option value="trial">Trial</option>
                  <option value="expired">Renewal Due</option>
                </select>
                <input
                  type="text"
                  placeholder="Technical notes / Supabase project URL"
                  value={editingClient.notes}
                  onChange={(e) => setEditingClient({ ...editingClient, notes: e.target.value })}
                  className="input-editorial md:col-span-3"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setEditingClient(null)} className="btn-outline-forest px-4 py-2 text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={savingConfig} className="btn-primary px-5 py-2 text-xs flex items-center gap-1.5">
                  <Save size={14} /> Save Client
                </button>
              </div>
            </form>
          )}

          {(draftConfig.registered_schools || []).length === 0 ? (
            <div className="editorial-panel rounded-2xl p-10 text-center">
              <Building2 size={30} className="mx-auto text-ink-muted mb-2" />
              <p className="text-sm font-semibold text-ink">No client schools logged yet</p>
              <p className="text-xs text-ink-muted mt-1">Click &quot;Register New School&quot; to maintain a record of every school you sell this ERP to.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {draftConfig.registered_schools.map((cli) => (
                <div key={cli.id} className="editorial-panel rounded-2xl p-5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-ink">{cli.school_name}</h4>
                        <p className="text-[11px] font-mono text-ink-muted">{cli.client_code || 'No code'}{cli.city ? ` · ${cli.city}` : ''}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        cli.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : cli.status === 'trial'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}>
                        {cli.plan} · {cli.status}
                      </span>
                    </div>
                    <div className="mt-3 space-y-1 text-xs text-ink-secondary">
                      {(cli.contact_name || cli.contact_phone) && (
                        <p className="flex items-center gap-1.5">
                          <PhoneCall size={12} className="text-accent" />
                          <span>{cli.contact_name || 'Contact'}{cli.contact_phone ? ` (${cli.contact_phone})` : ''}</span>
                        </p>
                      )}
                      {(cli.price || cli.renewal_date) && (
                        <p className="flex items-center gap-1.5">
                          <Clock size={12} className="text-accent" />
                          <span>{cli.price ? `₹${cli.price}` : ''}{cli.renewal_date ? ` · Renews ${cli.renewal_date}` : ''}</span>
                        </p>
                      )}
                      {cli.notes && <p className="text-[11px] text-ink-muted pt-1">{cli.notes}</p>}
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end pt-2 border-t border-line-subtle">
                    <button
                      type="button"
                      onClick={() => setEditingClient({ ...cli })}
                      className="btn-outline-forest px-3 py-1.5 text-[11px] flex items-center gap-1"
                    >
                      <Edit size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteClient(cli)}
                      className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold flex items-center gap-1 transition"
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= 5. BACKUP, RESTORE, SECURITY & AUDIT ================= */}
      {subTab === 'backup' && (
        <div className="space-y-5">
          {/* Backup & Safe Merge Restore */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="editorial-panel rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="p-2 rounded-xl bg-accent-soft text-accent">
                    <Download size={18} />
                  </span>
                  <h3 className="text-base font-bold text-ink">Full Database Backup (.json)</h3>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Downloads a complete snapshot of all {BACKUP_TABLES.length} school tables (students, fees, attendance, marksheets, staff, payroll, expenses, homework, timetables, settings). Zero data loss protection.
                </p>
                {devConfig.last_backup_at && (
                  <p className="text-[11px] text-emerald-700 font-semibold mt-3 flex items-center gap-1.5">
                    <CheckCircle2 size={13} /> Last backup: {new Date(devConfig.last_backup_at).toLocaleString()} ({devConfig.last_backup_summary?.total_records ?? 0} rows)
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExportBackup}
                className="btn-primary w-full py-3 text-xs flex items-center justify-center gap-2"
              >
                {isExporting ? <Loader2 size={15} className="animate-spin" /> : <FileJson size={15} />}
                <span>{isExporting ? 'Exporting Snapshot...' : 'Download Full Safety Backup'}</span>
              </button>
            </div>

            <div className="editorial-panel rounded-2xl p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="p-2 rounded-xl bg-accent-soft text-accent">
                    <Upload size={18} />
                  </span>
                  <h3 className="text-base font-bold text-ink">Safe Merge Restore (Non-Destructive)</h3>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Restores missing or modified records using <strong>upsert-only merge</strong>. Existing records that are not in the backup file are <strong>never deleted</strong>.
                </p>
              </div>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleSelectRestoreFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => restoreInputRef.current?.click()}
                className="btn-outline-forest w-full py-3 text-xs flex items-center justify-center gap-2"
              >
                <Upload size={15} />
                <span>Select Backup File to Preview</span>
              </button>
            </div>
          </div>

          {restorePreview && (
            <div className="rounded-2xl bg-accent-soft border border-accent/30 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-ink">Preview Backup: {restorePreview.filename}</h4>
                  <p className="text-xs text-ink-secondary">
                    Exported {new Date(restorePreview.data.exported_at).toLocaleString()} · {restorePreview.data.total_records} total records (Upsert-only — zero deletes)
                  </p>
                </div>
                <div className="flex gap-2">
                  <button type="button" disabled={isRestoring} onClick={() => setRestorePreview(null)} className="btn-outline-forest px-3.5 py-2 text-xs">
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isRestoring}
                    onClick={handleConfirmRestore}
                    className="btn-primary px-4 py-2 text-xs flex items-center gap-1.5"
                  >
                    {isRestoring ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                    <span>{isRestoring ? 'Restoring...' : 'Confirm Safe Merge Restore'}</span>
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(restorePreview.data.counts || {}).map(([tbl, cnt]) => (
                  <div key={tbl} className="bg-surface rounded-lg px-2.5 py-1.5 border border-line-subtle flex justify-between text-[11px]">
                    <span className="font-mono text-ink-muted truncate">{tbl}</span>
                    <span className="font-bold text-ink ml-2">{cnt}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Security Credentials */}
          <div className="editorial-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound size={17} className="text-accent" />
              <h3 className="text-base font-bold text-ink">Developer Security Credentials</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-1">Registered Developer Owner Email</label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={draftConfig.dev_owner_email || ''}
                    onChange={(e) => setDraftConfig({ ...draftConfig, dev_owner_email: e.target.value })}
                    placeholder="owner@domain.com"
                    className="input-editorial flex-1"
                  />
                  <button
                    type="button"
                    disabled={savingConfig}
                    onClick={() => persistConfig(draftConfig, 'OWNER_EMAIL_UPDATED', `Updated developer owner email to ${draftConfig.dev_owner_email || 'none'}`)}
                    className="btn-outline-forest px-4 py-2 text-xs shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>

              <form onSubmit={handleUpdatePasskey} className="space-y-2.5">
                <label className="text-xs font-semibold text-ink-secondary block">Rotate Master Passkey (SHA-256 Hashed)</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="password"
                    value={newPasskey}
                    onChange={(e) => setNewPasskey(e.target.value)}
                    placeholder="New passkey (6+ chars)"
                    className="input-editorial font-mono"
                  />
                  <input
                    type="password"
                    value={confirmPasskey}
                    onChange={(e) => setConfirmPasskey(e.target.value)}
                    placeholder="Confirm passkey"
                    className="input-editorial font-mono"
                  />
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={savingConfig} className="btn-primary px-5 py-2 text-xs">
                    Update Passkey
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Audit Log */}
          <div className="editorial-panel rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-ink">Developer &amp; Data Safety Audit Log</h3>
              <span className="text-[11px] text-ink-muted">{auditLogs.length} recent events</span>
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-ink-muted py-4">No audit entries recorded yet.</p>
            ) : (
              <div className="divide-y divide-line-subtle max-h-72 overflow-y-auto">
                {auditLogs.map((log, i) => (
                  <div key={log.id || i} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                    <div className="min-w-0">
                      <span className="inline-block font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-muted text-accent-text mr-2">
                        {log.action}
                      </span>
                      <span className="text-ink">{log.summary}</span>
                    </div>
                    <span className="text-[10.5px] text-ink-muted shrink-0">
                      {log.actor} · {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Protected Factory Reset (Developer Only) */}
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="p-2.5 rounded-xl bg-rose-600 text-white shrink-0">
                <RotateCcw size={17} />
              </span>
              <div>
                <h4 className="text-sm font-bold text-rose-950">Factory / Test Data Reset (Developer Only)</h4>
                <p className="text-xs text-rose-800/85 mt-0.5">
                  Completely hidden from School Admin &amp; Staff. Requires safety backup acknowledgment + Developer verification.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenResetModal}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition"
            >
              <RotateCcw size={14} /> Open Safe Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
