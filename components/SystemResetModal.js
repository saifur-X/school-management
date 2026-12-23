'use client';

import { useState, useEffect } from 'react';
import {
  X, AlertTriangle, Lock, Eye, EyeOff, Loader2, RotateCcw, CheckCircle2, ShieldAlert,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const DEFAULT_SELECTION = {
  erp_transactions: true,
  students: true,
  attendance: true,
  marksheets: true,
  notices: true,
  staff: true,
  class_configs: false,
  school_settings: false,
};

export default function SystemResetModal({
  isOpen,
  onClose,
  adminEmail,
  counts = {},
  onResetComplete,
  showToast,
}) {
  const [selected, setSelected] = useState({ ...DEFAULT_SELECTION });
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelected({ ...DEFAULT_SELECTION });
      setPassword('');
      setShowPass(false);
      setConfirmWord('');
      setErrorMsg('');
      setProgressText('');
      setIsResetting(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !isResetting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isResetting, onClose]);

  if (!isOpen) return null;

  const items = [
    {
      key: 'erp_transactions',
      label: 'ERP Billing & Fee Transactions',
      desc: 'Shob fee receipts, collected revenue ar due history clear hobe',
      badge: counts.transactions != null ? `${counts.transactions} records` : null,
    },
    {
      key: 'students',
      label: 'Students Directory',
      desc: 'Active, Alumni, Transferred shob student delete hobe (linked fees/marks/attendance soho)',
      badge: counts.students != null ? `${counts.students} students` : null,
    },
    {
      key: 'attendance',
      label: 'Attendance & Day Schedules',
      desc: 'Daily attendance sheets, monthly registers ar holiday marks clear hobe',
      badge: null,
    },
    {
      key: 'marksheets',
      label: 'Exam Marks & Transcripts',
      desc: 'Shob saved exam marks ar marksheet records clear hobe',
      badge: null,
    },
    {
      key: 'notices',
      label: 'Official Notice Board',
      desc: 'Shob published notices delete hobe',
      badge: counts.notices != null ? `${counts.notices} notices` : null,
    },
    {
      key: 'staff',
      label: 'Staff & Teachers',
      desc: 'Shob teacher/staff profiles, salaries ar login accounts delete hobe',
      badge: counts.staff != null ? `${counts.staff} staff` : null,
    },
    {
      key: 'class_configs',
      label: 'Class & Fee Configurations',
      desc: 'Optional — tick korle subjects ar class-wise fee setup-o reset hobe',
      badge: 'Optional',
    },
    {
      key: 'school_settings',
      label: 'School Profile & Branding',
      desc: 'Optional — tick korle school name, logo, banner ar address clear hobe',
      badge: 'Optional',
    },
  ];

  const toggleItem = (key) => {
    setSelected((prev) => {
      const nextVal = !prev[key];
      const next = { ...prev, [key]: nextVal };
      // If students are deleted, dependent student records must also be cleared to avoid FK errors
      if (key === 'students' && nextVal) {
        next.erp_transactions = true;
        next.attendance = true;
        next.marksheets = true;
      }
      return next;
    });
  };

  const selectTestDataOnly = () => setSelected({ ...DEFAULT_SELECTION });
  const selectFullWipe = () =>
    setSelected({
      erp_transactions: true,
      students: true,
      attendance: true,
      marksheets: true,
      notices: true,
      staff: true,
      class_configs: true,
      school_settings: true,
    });

  const selectedCount = Object.values(selected).filter(Boolean).length;
  const canSubmit =
    !isResetting &&
    selectedCount > 0 &&
    password.trim().length > 0 &&
    confirmWord.trim().toUpperCase() === 'RESET';

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;

    if (!adminEmail) {
      setErrorMsg('Admin session verify kora jacche na. Abar login koro.');
      return;
    }

    setIsResetting(true);
    setErrorMsg('');

    try {
      // 1. Strictly verify Admin password via Supabase Auth before wiping anything
      setProgressText('Verifying Admin password...');
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: adminEmail,
        password: password.trim(),
      });

      if (authError) {
        setErrorMsg('Admin password bhul! Sothik login password dao.');
        setIsResetting(false);
        setProgressText('');
        return;
      }

      const failedSteps = [];

      const safeDelete = async (label, table, filterCol) => {
        setProgressText(`Clearing ${label}...`);
        const { error } = await supabase.from(table).delete().not(filterCol, 'is', null);
        if (error) {
          failedSteps.push(`${table}: ${error.message}`);
        }
      };

      // 2. Delete child/dependent tables first (FK-safe order)
      if (selected.erp_transactions || selected.students) {
        await safeDelete('Fee Transactions', 'erp_transactions', 'id');
      }
      if (selected.marksheets || selected.students) {
        await safeDelete('Marksheets', 'marksheets', 'id');
      }
      if (selected.attendance || selected.students) {
        await safeDelete('Attendance Records', 'attendance', 'id');
        try {
          await supabase.from('attendance_day_types').delete().not('date', 'is', null);
        } catch (_) {}
        if (typeof window !== 'undefined') {
          Object.keys(localStorage).forEach((k) => {
            if (k.startsWith('day_type_')) localStorage.removeItem(k);
          });
        }
      }

      // 3. Delete main tables
      if (selected.notices) {
        await safeDelete('Notices', 'notices', 'id');
      }
      if (selected.students) {
        await safeDelete('Students', 'students', 'id');
        if (typeof window !== 'undefined') localStorage.removeItem('student_session');
      }
      if (selected.staff) {
        await safeDelete('Staff & Teachers', 'staff', 'id');
        if (typeof window !== 'undefined') localStorage.removeItem('teacher_session');
      }
      if (selected.class_configs) {
        await safeDelete('Class Configurations', 'class_configs', 'class_name');
      }
      if (selected.school_settings) {
        setProgressText('Clearing School Profile...');
        const { error } = await supabase.from('school_settings').delete().eq('id', 1);
        if (error) {
          failedSteps.push(`school_settings: ${error.message}`);
        }
        if (typeof window !== 'undefined') localStorage.removeItem('school_brand_cache');
      }

      setProgressText('Refreshing portal...');
      if (onResetComplete) {
        await onResetComplete(selected);
      }

      if (failedSteps.length > 0) {
        setErrorMsg('Kichu data clear hoyni: ' + failedSteps.join(' | '));
        showToast('Partial reset completed — kichu table-e permission issue ache.', 'error');
      } else {
        showToast('Selected data successfully reset! Ekhon fresh vabe use korte paro.');
        onClose();
      }
    } catch (err) {
      setErrorMsg('Reset failed: ' + (err?.message || 'Unknown error'));
    } finally {
      setIsResetting(false);
      setProgressText('');
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-[80] flex items-center justify-center p-3 sm:p-4"
      onClick={() => {
        if (!isResetting) onClose();
      }}
    >
      <div
        className="editorial-panel rounded-2xl max-w-xl w-full max-h-[90dvh] flex flex-col overflow-hidden relative border-rose-300 animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header */}
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-rose-200 bg-rose-50/80 shrink-0">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-rose-600 text-white shrink-0">
              <ShieldAlert size={18} />
            </span>
            <div>
              <h3 className="text-lg sm:text-xl font-sans tracking-tight font-bold text-rose-950 leading-tight">
                System Reset (Admin Only)
              </h3>
              <p className="text-[11px] text-rose-800/85 mt-0.5">
                Password-protected factory reset — test data muche fresh start koro
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isResetting}
            onClick={onClose}
            aria-label="Close modal"
            className="text-rose-800 hover:text-rose-950 bg-rose-100 p-2 rounded-full transition shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto overscroll-contain flex-1 px-5 sm:px-6 py-4">
          <form onSubmit={handleConfirmReset} className="space-y-4 pb-2">
            {/* Warning Box */}
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
              <AlertTriangle size={16} className="text-amber-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Dhyan dao:</strong> Reset korle selected data permanently delete hoye jabe, undo kora jabe na. Default vabe <strong>School Profile</strong> ar <strong>Class Config</strong> safe rakha hoyeche.
              </p>
            </div>

            {/* Quick Selectors */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A887E]">
                Select Data to Clear ({selectedCount}/{items.length})
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={selectTestDataOnly}
                  className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#E6F4F1] hover:bg-[#E3E3DA] text-[#162420] transition"
                >
                  Test Data Only
                </button>
                <button
                  type="button"
                  onClick={selectFullWipe}
                  className="px-3 py-1 rounded-full text-[11px] font-bold bg-rose-100 hover:bg-rose-200 text-rose-800 transition"
                >
                  Select All
                </button>
              </div>
            </div>

            {/* Module Checkboxes */}
            <div className="space-y-2">
              {items.map((item) => {
                const checked = Boolean(selected[item.key]);
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition ${
                      checked
                        ? 'bg-rose-50/70 border-rose-300'
                        : 'bg-[#F6F8FA] border-[#162420]/15 opacity-80'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(item.key)}
                      className="mt-0.5 w-4 h-4 accent-rose-600 rounded shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#162420]">{item.label}</span>
                        {item.badge && (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            item.badge === 'Optional'
                              ? 'bg-[#E6F4F1] text-[#57564F]'
                              : 'bg-rose-100 text-rose-700'
                          }`}>
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8A887E] mt-0.5 leading-snug">{item.desc}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Password & Confirmation Verification */}
            <div className="pt-3 border-t border-[#162420]/15 space-y-3">
              <div>
                <label className="text-xs font-bold text-[#162420] block mb-1">
                  Admin Password Verify Koro *
                </label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-3 text-[#8A887E]" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="Tomar Admin login password likho"
                    className="input-editorial pl-10 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-2.5 text-[#8A887E] hover:text-[#162420] p-0.5"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#162420] block mb-1">
                  Confirm korte <span className="font-mono text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">RESET</span> likho *
                </label>
                <input
                  type="text"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  placeholder="Type RESET"
                  className="input-editorial font-mono font-bold uppercase tracking-widest"
                  required
                />
              </div>

              {errorMsg && (
                <div className="bg-rose-50 border border-rose-300 text-rose-700 px-3.5 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {progressText && (
                <div className="bg-[#F6F8FA] border border-[#162420]/15 text-[#162420] px-3.5 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin text-[#0D6E5E] shrink-0" />
                  <span>{progressText}</span>
                </div>
              )}

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={onClose}
                  className="btn-outline-forest flex-1 py-3 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold rounded-full py-3 text-xs flex items-center justify-center gap-2 shadow-lg transition"
                >
                  {isResetting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Resetting...
                    </>
                  ) : (
                    <>
                      <RotateCcw size={15} /> Reset Selected Data
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
