'use client';

import { useState, useEffect } from 'react';
import { X, Shield, CheckCircle2, Loader2, AlertTriangle, Copy, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  PERMISSION_MODULES,
  PERMISSION_PRESETS,
  resolveStaffPermissions,
} from '../lib/permissions';

const SETUP_SQL = `ALTER TABLE staff ADD COLUMN IF NOT EXISTS permissions jsonb DEFAULT '{}'::jsonb;`;

export default function StaffPermissionsModal({
  staffMember,
  onClose,
  onUpdated,
  showToast,
}) {
  const [perms, setPerms] = useState({});
  const [isActiveAccount, setIsActiveAccount] = useState(true);
  const [savingKey, setSavingKey] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [missingColumnError, setMissingColumnError] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    if (!staffMember) return;
    setPerms(resolveStaffPermissions(staffMember));
    setIsActiveAccount(
      !staffMember.status || String(staffMember.status).trim().toLowerCase() === 'active'
    );
    setMissingColumnError(false);
    setSavedNotice(false);
  }, [staffMember]);

  if (!staffMember) return null;

  const persistUpdate = async (nextPerms, nextActive, keyLabel) => {
    setSavingKey(keyLabel);
    setSavedNotice(false);
    const nextStatus = nextActive ? 'Active' : 'Inactive';

    const { error } = await supabase
      .from('staff')
      .update({
        permissions: nextPerms,
        status: nextStatus,
      })
      .eq('id', staffMember.id);

    setSavingKey('');

    if (error) {
      if (String(error.message || '').toLowerCase().includes('permissions')) {
        setMissingColumnError(true);
        showToast('Supabase staff table-e permissions column add korte hobe!', 'error');
      } else {
        showToast('Permission update failed: ' + error.message, 'error');
      }
      return false;
    }

    setMissingColumnError(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
    if (onUpdated) {
      onUpdated({ ...staffMember, permissions: nextPerms, status: nextStatus });
    }
    return true;
  };

  const handleToggle = async (key) => {
    const prev = perms;
    const next = { ...perms, [key]: !perms[key] };
    setPerms(next);
    const ok = await persistUpdate(next, isActiveAccount, key);
    if (!ok) setPerms(prev);
  };

  const handleAccountToggle = async () => {
    const prev = isActiveAccount;
    const next = !isActiveAccount;
    setIsActiveAccount(next);
    const ok = await persistUpdate(perms, next, 'account_status');
    if (!ok) setIsActiveAccount(prev);
  };

  const handleApplyPreset = async (presetId) => {
    const preset = PERMISSION_PRESETS[presetId];
    if (!preset) return;
    const prev = perms;
    const next = { ...preset.perms };
    setPerms(next);
    const ok = await persistUpdate(next, isActiveAccount, 'preset');
    if (!ok) setPerms(prev);
    else showToast(`${preset.label} applied for ${staffMember.name}!`);
  };

  const handleCopySql = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    }
  };

  const enabledCount = PERMISSION_MODULES.filter((m) => perms[m.key]).length;

  return (
    <div className="fixed inset-0 bg-[#0F172A]/70 backdrop-blur-md z-[75] flex items-center justify-center p-3 sm:p-4">
      <div className="editorial-panel rounded-3xl max-w-xl w-full p-5 sm:p-7 relative max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#0F172A]/15 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-2xl bg-[#EFF6FF] text-[#2563EB]">
                <Shield size={18} />
              </span>
              <div>
                <h3 className="text-lg sm:text-xl font-sans tracking-tight font-bold text-[#0F172A] leading-tight">
                  Access Control
                </h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  <strong className="text-[#0F172A]">{staffMember.name}</strong> · {staffMember.role}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {savingKey ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#475569] bg-[#EDF2F7] px-2.5 py-1 rounded-full">
                <Loader2 size={12} className="animate-spin text-[#2563EB]" /> Saving...
              </span>
            ) : savedNotice ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
                <CheckCircle2 size={12} /> Saved
              </span>
            ) : (
              <span className="text-[11px] font-bold text-[#1D4ED8] bg-[#EFF6FF] px-2.5 py-1 rounded-full">
                {enabledCount}/{PERMISSION_MODULES.length} ON
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-[#475569] hover:text-[#0F172A] bg-[#EDF2F7] p-2 rounded-full transition"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto flex-1 py-4 space-y-4 pr-1">
          {/* Missing Column SQL Helper Banner */}
          {missingColumnError && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 text-xs text-amber-950 space-y-2">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle size={14} className="text-amber-700 shrink-0" />
                One-time Supabase setup required:
              </p>
              <p className="text-[11px] text-amber-900">
                Supabase SQL Editor-e ei 1 line query run kore abar toggle koro:
              </p>
              <div className="flex items-center gap-2 bg-[#0F172A] text-[#F4F7FB] p-2.5 rounded-xl font-mono text-[10px]">
                <code className="flex-1 overflow-x-auto">{SETUP_SQL}</code>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="bg-[#2563EB] text-white px-2.5 py-1 rounded-lg font-sans font-bold text-[10px] shrink-0 flex items-center gap-1"
                >
                  {copiedSql ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
                </button>
              </div>
            </div>
          )}

          {/* Account Login Active/Paused Master Switch */}
          <div className="bg-[#0F172A] text-[#F4F7FB] rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#FFFFFF]">Login Account Status</p>
              <p className="text-[11px] text-[#F4F7FB]/75 mt-0.5">
                {isActiveAccount
                  ? 'Active — ei teacher portal-e login korte parbe'
                  : 'Paused — login off kora ache'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActiveAccount}
              onClick={handleAccountToggle}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                isActiveAccount ? 'bg-[#2563EB]' : 'bg-[#F4F7FB]/25'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                  isActiveAccount ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 1-Tap Quick Presets */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
              Quick Presets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(PERMISSION_PRESETS).map(([presetId, preset]) => (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => handleApplyPreset(presetId)}
                  className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#F8FAFC] hover:bg-[#EDF2F7] text-[#0F172A] border border-[#0F172A]/15 transition"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Individual Module Toggle Switches */}
          <div className="space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Module Permissions (Toggle ON / OFF)
            </p>
            {PERMISSION_MODULES.map((mod) => {
              const enabled = Boolean(perms[mod.key]);
              return (
                <div
                  key={mod.key}
                  onClick={() => handleToggle(mod.key)}
                  className={`cursor-pointer rounded-2xl p-3.5 border transition flex items-center justify-between gap-3 ${
                    enabled
                      ? 'bg-[#FFFFFF] border-[#0F172A]/25 shadow-sm'
                      : 'bg-[#F8FAFC]/70 border-[#0F172A]/10 opacity-80'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A]">{mod.label}</p>
                    <p className="text-[11px] text-[#64748B] mt-0.5 leading-snug">{mod.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`Toggle ${mod.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggle(mod.key);
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                      enabled ? 'bg-[#2563EB]' : 'bg-[#0F172A]/20'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-[#0F172A]/15 flex justify-end shrink-0">
          <button type="button" onClick={onClose} className="btn-forest px-6 py-2.5 text-xs">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
