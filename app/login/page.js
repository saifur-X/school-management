'use client';

import { useState, useEffect, useRef } from 'react';
import {
  supabase,
  isSupabaseConfigured,
  getActiveSchoolConnection,
  setActiveSchoolConnection,
  clearActiveSchoolConnection,
} from '../../lib/supabase';
import { normalizeImageUrl, handleImgError } from '../../lib/imageUrl';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  School, User, Lock, Loader2, ShieldCheck, GraduationCap, Briefcase,
  AlertCircle, ArrowRight, Eye, EyeOff, PhoneCall, CheckCircle2,
  AlertTriangle, KeyRound, HelpCircle, ChevronDown, ChevronUp, X,
} from 'lucide-react';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import ThemeToggle from '../../components/ThemeToggle';
import {
  loadDeveloperControls,
  resolveSchoolByCode,
  resolveSchoolByIdentifier,
  getEffectiveLicenseStatus,
  DEFAULT_DEVELOPER_CONTROLS,
} from '../../lib/developerControl';
import {
  extractPrefixFromId,
  inferRoleHintFromId,
  verifyCredential,
  setAdminSession,
  clearAdminSession,
  getAdminSession,
  readSavedAccounts,
  saveAccountToDevice,
  removeSavedAccount,
  rowMatchesSchool,
} from '../../lib/idSystem';

export default function Login() {
  const router = useRouter();
  const passwordInputRef = useRef(null);
  const { viewMode, setViewMode, isMobileView } = useViewMode();

  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('Signing in...');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [devStatus, setDevStatus] = useState(DEFAULT_DEVELOPER_CONTROLS);
  const [brandLoaded, setBrandLoaded] = useState(false);

  // Unified Instagram-style ID + Password state
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [savedAccounts, setSavedAccounts] = useState([]);
  const [presetSchool, setPresetSchool] = useState(null); // optional ?school=CODE context (no school name/logo shown)

  const roleHint = inferRoleHintFromId(loginId);

  useEffect(() => {
    let isMounted = true;
    router.prefetch('/');

    if (typeof window !== 'undefined') {
      setSavedAccounts(readSavedAccounts());
      const existingAdmin = getAdminSession();
      const localTeacher = localStorage.getItem('teacher_session');
      const localStudent = localStorage.getItem('student_session');
      if (existingAdmin?.active || localTeacher || localStudent) {
        router.replace('/');
        return;
      }
    }

    // Load global Owner software brand ONLY (never leaks school brand before login!)
    loadDeveloperControls()
      .then((devRes) => {
        if (isMounted && devRes?.config) {
          setDevStatus(devRes.config);
        }
      })
      .finally(() => {
        if (isMounted) setBrandLoaded(true);
      });

    // Silently support ?school=CODE deep link without showing school name/logo
    const initFromQuery = async () => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const urlCode = params.get('school')?.trim().toUpperCase();
      if (urlCode) {
        const res = await resolveSchoolByCode(urlCode);
        if (isMounted && res.found && res.license) {
          if (res.hasCustomDb) {
            setActiveSchoolConnection({
              client_code: res.client_code,
              supabase_url: res.license.supabase_url,
              supabase_anon_key: res.license.supabase_anon_key,
            });
          } else {
            clearActiveSchoolConnection();
          }
          setPresetSchool({
            client_code: res.client_code,
            school_prefix: res.license.school_prefix || extractPrefixFromId(res.client_code),
            has_custom_db: res.hasCustomDb,
            status: res.status || 'active',
          });
        }
      } else {
        const existing = getActiveSchoolConnection();
        if (existing?.client_code && existing?.has_custom_db && isMounted) {
          setPresetSchool({
            client_code: existing.client_code,
            school_prefix: extractPrefixFromId(existing.client_code),
            has_custom_db: true,
            status: 'active',
          });
        } else if (existing?.client_code && !existing?.has_custom_db) {
          clearActiveSchoolConnection();
        }
      }

      if (getActiveSchoolConnection()?.has_custom_db) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session && isMounted) router.replace('/');
        } catch (_) {}
      }
    };

    initFromQuery();
    return () => { isMounted = false; };
  }, [router]);

  const handleSelectSavedAccount = (acct) => {
    setLoginId(acct.userId);
    setPassword('');
    setErrorMsg('');
    setTimeout(() => passwordInputRef.current?.focus(), 40);
  };

  const handleRemoveSaved = (e, userId) => {
    e.stopPropagation();
    setSavedAccounts(removeSavedAccount(userId));
  };

  const handleUnifiedLogin = async (e) => {
    e.preventDefault();
    if (isLoading) return;

    const cleanId = loginId.trim();
    const upperId = cleanId.toUpperCase();
    const cleanPass = password.trim();

    if (!cleanId || !cleanPass) {
      setErrorMsg('Please enter both your Login ID and Password.');
      return;
    }

    setIsLoading(true);
    setLoadingText('Identifying account...');
    setErrorMsg('');

    try {
      // Step 1: Automatically resolve school from ID prefix (e.g. DPS260001 -> DPS) or preset ?school= context
      let schoolInfo = null;
      const detectedPrefix = extractPrefixFromId(upperId);

      if (detectedPrefix || upperId.includes('-SCH-') || upperId.includes('-ADM-')) {
        const r = await resolveSchoolByIdentifier(upperId);
        if (r.found && r.license) schoolInfo = r;
      }
      if (!schoolInfo && presetSchool?.client_code) {
        const r = await resolveSchoolByCode(presetSchool.client_code);
        if (r.found && r.license) {
          schoolInfo = {
            ...r,
            school_prefix: r.license.school_prefix || extractPrefixFromId(r.client_code),
            admin_login_id: String(r.license.admin_login_id || '').toUpperCase(),
          };
        }
      }

      // STRICT ISOLATION: Never connect any school to the Master DB!
      if (!schoolInfo?.license) {
        setErrorMsg('Could not find a registered school matching this ID. Please check your 3-letter prefixed ID (e.g. DPS260001 or DPS-ADM-01).');
        setIsLoading(false);
        return;
      }
      if (String(schoolInfo.status || '').toLowerCase() === 'suspended') {
        setErrorMsg('This school portal is temporarily suspended. Please contact your school or software provider.');
        setIsLoading(false);
        return;
      }
      if (!schoolInfo.hasCustomDb) {
        clearActiveSchoolConnection();
        setErrorMsg('This school does not have its personal database linked yet. No school can run on the main database — please contact your software provider.');
        setIsLoading(false);
        return;
      }

      // Connect browser strictly to THAT school's own personal Supabase project
      setActiveSchoolConnection({
        client_code: schoolInfo.client_code,
        supabase_url: schoolInfo.license.supabase_url,
        supabase_anon_key: schoolInfo.license.supabase_anon_key,
      });

      const activeClientCode = schoolInfo.client_code;
      const activePrefix = schoolInfo.school_prefix || detectedPrefix || '';

      // Clear stale role sessions before signing into the new account
      const finishLogin = (roleKey, savedMeta) => {
        saveAccountToDevice(savedMeta);
        setLoadingText(`Opening ${roleKey === 'admin' ? 'Admin' : roleKey === 'teacher' ? 'Staff' : 'Student'} Dashboard...`);
        router.replace('/');
      };

      // Step 2: Check SCHOOL ADMIN ID + SHA-256 Password (zero email required!)
      const lic = schoolInfo.license;
      const expectedAdminId = String(schoolInfo.admin_login_id || lic.admin_login_id || '').trim().toUpperCase();
      if (expectedAdminId && upperId === expectedAdminId) {
        if (!lic.admin_password_hash) {
          setErrorMsg('Admin password is not set yet. Complete /activate first or contact your software provider.');
          setIsLoading(false);
          return;
        }
        const ok = await verifyCredential(cleanPass, lic.admin_password_hash);
        if (!ok) {
          setErrorMsg('Incorrect Admin ID or Password.');
          setIsLoading(false);
          return;
        }
        localStorage.removeItem('teacher_session');
        localStorage.removeItem('student_session');
        setAdminSession({
          loginId: expectedAdminId,
          clientCode: schoolInfo.client_code,
          schoolPrefix: activePrefix,
          actor: lic.principal_name || 'School Admin',
        });
        finishLogin('admin', {
          userId: expectedAdminId,
          displayLabel: lic.principal_name || 'Admin',
          role: 'admin',
          schoolPrefix: activePrefix,
          clientCode: schoolInfo.client_code,
        });
        return;
      }

      setLoadingText('Verifying ID & Password...');

      // Step 3: Check TEACHER / STAFF (by prefixed staff_id_code OR legacy 10-digit mobile)
      let staffRow = null;
      try {
        const { data: byCode, error: codeErr } = await supabase
          .from('staff')
          .select('*')
          .eq('staff_id_code', upperId)
          .maybeSingle();
        if (!codeErr && byCode && rowMatchesSchool(byCode, activeClientCode, activePrefix)) {
          staffRow = byCode;
        }
      } catch (_) {}

      if (!staffRow) {
        try {
          const { data: byPhone } = await supabase
            .from('staff')
            .select('*')
            .eq('phone', cleanId)
            .maybeSingle();
          if (byPhone && rowMatchesSchool(byPhone, activeClientCode, activePrefix)) {
            staffRow = byPhone;
          }
        } catch (_) {}
      }

      if (staffRow) {
        const hashOk = staffRow.password_hash ? await verifyCredential(cleanPass, staffRow.password_hash) : false;
        const legacyOk = staffRow.password && String(staffRow.password).trim() === cleanPass;
        if (!hashOk && !legacyOk) {
          setErrorMsg('Incorrect Password for this Staff ID.');
          setIsLoading(false);
          return;
        }
        if (staffRow.status && String(staffRow.status).trim().toLowerCase() !== 'active') {
          setErrorMsg('Your staff account is currently paused. Contact your School Admin.');
          setIsLoading(false);
          return;
        }
        clearAdminSession();
        localStorage.removeItem('student_session');
        localStorage.setItem('teacher_session', JSON.stringify(staffRow));
        finishLogin('teacher', {
          userId: staffRow.staff_id_code || staffRow.phone,
          displayLabel: staffRow.name,
          role: 'teacher',
          schoolPrefix: staffRow.school_prefix || activePrefix,
          clientCode: staffRow.client_code || activeClientCode,
        });
        return;
      }

      // Step 4: Check STUDENT (by school-prefixed Unique ID like DPS260001 OR legacy numeric ID)
      let studentRow = null;
      try {
        const { data: byUpper } = await supabase
          .from('students')
          .select('*')
          .eq('unique_id', upperId)
          .maybeSingle();
        if (byUpper && rowMatchesSchool(byUpper, activeClientCode, activePrefix)) {
          studentRow = byUpper;
        }
      } catch (_) {}

      if (!studentRow && cleanId !== upperId) {
        try {
          const { data: byRaw } = await supabase
            .from('students')
            .select('*')
            .eq('unique_id', cleanId)
            .maybeSingle();
          if (byRaw && rowMatchesSchool(byRaw, activeClientCode, activePrefix)) {
            studentRow = byRaw;
          }
        } catch (_) {}
      }

      if (studentRow) {
        const customHashOk = studentRow.portal_password_hash
          ? await verifyCredential(cleanPass, studentRow.portal_password_hash)
          : false;
        // Default password for students is Date of Birth (YYYY-MM-DD) until they set a custom password
        const dobMatch =
          !studentRow.portal_password_hash &&
          studentRow.dob &&
          String(studentRow.dob).split('T')[0].trim() === cleanPass;

        if (!customHashOk && !dobMatch) {
          setErrorMsg(
            studentRow.portal_password_hash
              ? 'Incorrect Student Password.'
              : 'Incorrect Password. Default student password is Date of Birth (YYYY-MM-DD).'
          );
          setIsLoading(false);
          return;
        }
        if (studentRow.status && String(studentRow.status).trim().toLowerCase() !== 'active') {
          setErrorMsg('This student profile is currently inactive. Contact the school office.');
          setIsLoading(false);
          return;
        }
        clearAdminSession();
        localStorage.removeItem('teacher_session');
        localStorage.setItem('student_session', JSON.stringify(studentRow));
        finishLogin('student', {
          userId: String(studentRow.unique_id),
          displayLabel: studentRow.name,
          role: 'student',
          schoolPrefix: studentRow.school_prefix || activePrefix,
          clientCode: studentRow.client_code || activeClientCode,
        });
        return;
      }

      setErrorMsg('ID not found or Password is incorrect. Double-check your ID (e.g. DPS-ADM-01, DPST26001, or DPS260001).');
      setIsLoading(false);
    } catch (_) {
      setErrorMsg('Could not sign in right now. Please verify your connection and try again.');
      setIsLoading(false);
    }
  };

  const renderRoleBadge = (role) => {
    if (role === 'admin') return { label: 'Admin', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: ShieldCheck };
    if (role === 'teacher') return { label: 'Teacher', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: Briefcase };
    return { label: 'Student', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: GraduationCap };
  };

  const renderFormContent = () => (
    <div className="w-full space-y-4">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">Sign in with your ID</h2>
        <p className="text-xs text-ink-muted mt-1">
          Enter your unique ID &amp; password — your role dashboard opens automatically. No email required!
        </p>
      </div>

      {/* Instagram-Style Saved Account Switcher (NO Passwords & NO School Name/Logo!) */}
      {savedAccounts.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-ink-muted">Saved on this device</p>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {savedAccounts.map((acct) => {
              const meta = renderRoleBadge(acct.role);
              const selected = loginId.trim().toUpperCase() === acct.userId;
              return (
                <button
                  key={acct.userId}
                  type="button"
                  onClick={() => handleSelectSavedAccount(acct)}
                  className={`group relative shrink-0 flex items-center gap-2 pl-2 pr-6 py-1.5 rounded-xl border text-left transition ${
                    selected
                      ? 'bg-accent-soft border-accent text-ink shadow-xs'
                      : 'bg-surface-muted border-line-subtle hover:border-line-strong text-ink-secondary'
                  }`}
                >
                  <span className="w-7 h-7 rounded-full bg-[#0E1F1C] text-teal-200 text-[10px] font-black flex items-center justify-center shrink-0">
                    {acct.initials || 'ID'}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-mono text-[11px] font-bold text-ink leading-tight">{acct.userId}</span>
                    <span className="block text-[9.5px] font-semibold text-ink-muted leading-tight">{meta.label}</span>
                  </span>
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => handleRemoveSaved(e, acct.userId)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleRemoveSaved(e, acct.userId); }}
                    aria-label="Remove saved ID"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-rose-600 p-0.5 rounded-full opacity-70 group-hover:opacity-100"
                  >
                    <X size={11} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {presetSchool?.client_code && !roleHint?.prefix && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-accent-soft/60 border border-accent/20 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <CheckCircle2 size={13} className="text-accent shrink-0" />
            Device linked: <strong className="font-mono text-accent">{presetSchool.client_code}</strong>
          </span>
          <button
            type="button"
            onClick={() => { clearActiveSchoolConnection(); setPresetSchool(null); }}
            className="text-[10.5px] font-bold text-accent hover:underline"
          >
            Clear
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2"
        >
          <AlertCircle size={15} className="shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleUnifiedLogin} className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="unified-login-id" className="text-xs font-semibold text-ink-secondary">
              Login ID
            </label>
            {roleHint && (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${renderRoleBadge(roleHint.role).cls}`}>
                {roleHint.label}{roleHint.prefix ? ` · ${roleHint.prefix}` : ''}
              </span>
            )}
          </div>
          <div className="relative">
            <User className="absolute left-3.5 top-3 text-ink-muted" size={15} />
            <input
              id="unified-login-id"
              type="text"
              autoComplete="username"
              placeholder="e.g. DPS-ADM-01, DPST26001, or DPS260001"
              value={loginId}
              onChange={(e) => { setLoginId(e.target.value.toUpperCase()); setErrorMsg(''); }}
              className="input-editorial pl-10 font-mono uppercase tracking-wide font-semibold"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="unified-password" className="text-xs font-semibold text-ink-secondary block mb-1.5">
            Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-3 text-ink-muted" size={15} />
            <input
              ref={passwordInputRef}
              id="unified-password"
              type={showPass ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter password (Students default: DOB YYYY-MM-DD)"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setErrorMsg(''); }}
              className="input-editorial pl-10 pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              aria-label={showPass ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-2.5 text-ink-muted hover:text-ink p-0.5 transition"
            >
              {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="btn-primary w-full py-3.5 text-sm flex justify-center items-center gap-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="animate-spin" size={16} />
              <span>{loadingText}</span>
            </>
          ) : (
            <>
              <span>Log In to Dashboard</span>
              <ArrowRight size={15} />
            </>
          )}
        </button>
      </form>

      {/* Friendly Inline Function Guide: Which ID opens which dashboard */}
      <div className="rounded-xl border border-line-subtle bg-surface-muted/70 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setShowHelp(!showHelp)}
          className="w-full flex items-center justify-between text-xs font-semibold text-ink-secondary hover:text-ink"
        >
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle size={13} className="text-accent" />
            Which ID &amp; Password should I use?
          </span>
          {showHelp ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {showHelp && (
          <div className="mt-2 pt-2 border-t border-line-subtle space-y-1.5 text-[11px] text-ink-secondary">
            <p><strong className="text-ink">School Admin:</strong> <code>DPS-ADM-01</code> + your private Admin password → opens full School Management Dashboard.</p>
            <p><strong className="text-ink">Teacher / Staff:</strong> <code>DPST26001</code> (or registered mobile) + staff password → opens Teacher Workspace.</p>
            <p><strong className="text-ink">Student / Parent:</strong> <code>DPS260001</code> (starts with your school’s 3 letters) + Date of Birth <code>YYYY-MM-DD</code> (or your custom password).</p>
          </div>
        )}
      </div>

      {(devStatus?.maintenance_mode ||
        getEffectiveLicenseStatus(devStatus) === 'suspended') && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-300 text-amber-950 px-3.5 py-2.5 rounded-xl text-[11.5px] font-medium flex items-start gap-2"
        >
          <AlertTriangle size={15} className="shrink-0 text-amber-700 mt-0.5" />
          <div>
            <p className="font-bold">
              {devStatus.maintenance_mode ? 'Maintenance Mode Active' : 'License Suspended'}
            </p>
            <p className="text-amber-900/80 mt-0.5">
              {devStatus.maintenance_mode
                ? devStatus.maintenance_message
                : 'Portal is temporarily paused. All school data is safe. Contact your software provider.'}
            </p>
          </div>
        </div>
      )}

      <div className="pt-3 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted font-medium">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-accent" />
          <span>ID-routed isolated school access</span>
        </span>
        <Link
          href="/activate"
          className="inline-flex items-center gap-1 text-ink-muted hover:text-accent font-semibold transition"
        >
          <KeyRound size={12} />
          <span>Activate School Key</span>
        </Link>
      </div>
    </div>
  );

  const softwareName = devStatus?.software_name || 'i MS School ERP';
  const softwareLogo = devStatus?.software_logo_url || '';
  const softwareTagline =
    devStatus?.software_tagline ||
    'One unified ID login for Schools, Teachers & Students — strictly isolated per school.';

  return (
    <div className="min-h-[100dvh] auth-canvas flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-ink">
      <div className={`w-full ${isMobileView ? 'max-w-[430px]' : 'max-w-4xl'} flex flex-wrap items-center justify-between gap-2 mb-4`}>
        <div className="inline-flex items-center gap-2 text-xs font-bold text-ink">
          {softwareLogo ? (
            <img
              src={normalizeImageUrl(softwareLogo, 200)}
              referrerPolicy="no-referrer"
              onError={handleImgError(softwareLogo, false)}
              alt={softwareName}
              className="w-7 h-7 rounded-lg bg-white p-0.5 object-contain border border-line-subtle"
            />
          ) : (
            <span className="w-7 h-7 rounded-lg bg-[#0E1F1C] text-white flex items-center justify-center">
              <School size={14} className="text-teal-300" />
            </span>
          )}
          <span className="tracking-tight">{softwareName}</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} compact />
        </div>
      </div>

      {isMobileView ? (
        <div className="w-full max-w-[430px] editorial-panel rounded-2xl overflow-hidden shadow-elevated animate-fade-in">
          <div className="bg-[#0E1F1C] text-white px-5 py-4 flex items-center gap-3.5 border-b border-teal-500/30">
            {softwareLogo ? (
              <img
                src={normalizeImageUrl(softwareLogo, 500)}
                referrerPolicy="no-referrer"
                onError={handleImgError(softwareLogo, false)}
                alt={softwareName}
                className="w-11 h-11 rounded-xl bg-white p-1 object-contain shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 text-teal-300 flex items-center justify-center shrink-0">
                <School size={21} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              {!brandLoaded ? (
                <div className="h-4 w-36 bg-white/15 rounded animate-pulse" />
              ) : (
                <h1 className="font-bold tracking-tight text-base text-white truncate">{softwareName}</h1>
              )}
              <p className="text-[11px] text-slate-300/80 truncate mt-0.5">{softwareTagline}</p>
            </div>
          </div>
          <div className="bg-surface p-5 sm:p-6">{renderFormContent()}</div>
        </div>
      ) : (
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 editorial-panel rounded-2xl overflow-hidden shadow-elevated animate-fade-in">
          <div className="md:col-span-5 bg-[#0E1F1C] text-white p-8 flex flex-col justify-between relative overflow-hidden">
            <div className="relative z-10 space-y-6">
              {softwareLogo ? (
                <img
                  src={normalizeImageUrl(softwareLogo, 500)}
                  referrerPolicy="no-referrer"
                  onError={handleImgError(softwareLogo, false)}
                  alt={softwareName}
                  className="w-14 h-14 rounded-2xl bg-white p-1.5 object-contain shadow-md"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 text-teal-300 flex items-center justify-center">
                  <School size={26} />
                </div>
              )}

              <div>
                {!brandLoaded ? (
                  <div className="space-y-2">
                    <div className="h-6 w-48 bg-white/15 rounded-lg animate-pulse" />
                    <div className="h-3.5 w-32 bg-white/10 rounded-lg animate-pulse" />
                  </div>
                ) : (
                  <h1 className="text-2xl font-bold tracking-tight leading-snug text-white">{softwareName}</h1>
                )}
                <p className="text-xs text-slate-300/75 mt-2 leading-relaxed">{softwareTagline}</p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-200/90 pt-2">
                {[
                  'Auto Role Detection from Your Unique ID',
                  'No Email Needed — Just ID & Password',
                  '3-Letter School Prefix Keeps Every School Isolated',
                  'Smart Attendance, Fees, Marksheets & ID Cards',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-teal-400 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative z-10 pt-6 mt-8 border-t border-white/10 space-y-2 text-xs text-slate-300/80">
              {devStatus?.dev_support_name && (
                <p className="text-[11px] font-semibold text-teal-200/90">Powered by {devStatus.dev_support_name}</p>
              )}
              {devStatus?.dev_support_phone && (
                <p className="flex items-center gap-2 font-mono">
                  <PhoneCall size={13} className="text-teal-400 shrink-0" />
                  <span>{devStatus.dev_support_phone}</span>
                </p>
              )}
              {!devStatus?.dev_support_phone && (
                <p className="text-[11px] text-slate-400">Your school logo &amp; name appear after sign in</p>
              )}
            </div>
          </div>

          <div className="md:col-span-7 bg-surface p-7 sm:p-10 flex items-center">{renderFormContent()}</div>
        </div>
      )}
    </div>
  );
}
