'use client';

import { useState, useEffect } from 'react';
import {
  supabase,
  isSupabaseConfigured,
  getActiveSchoolConnection,
  setActiveSchoolConnection,
  clearActiveSchoolConnection,
} from '../../lib/supabase';
import { normalizeImageUrl, handleImgError } from '../../lib/imageUrl';
import { useRouter } from 'next/navigation';
import {
  School, User, Lock, Phone, Mail, Loader2, ShieldCheck,
  GraduationCap, Briefcase, AlertCircle, ArrowRight, Eye, EyeOff,
  PhoneCall, CheckCircle2, AlertTriangle, KeyRound, Building2,
} from 'lucide-react';
import Link from 'next/link';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import ThemeToggle from '../../components/ThemeToggle';
import {
  loadDeveloperControls,
  resolveSchoolByCode,
  getEffectiveLicenseStatus,
  DEFAULT_DEVELOPER_CONTROLS,
} from '../../lib/developerControl';

export default function Login() {
  const router = useRouter();
  const { viewMode, setViewMode, isMobileView } = useViewMode();

  const [loginType, setLoginType] = useState('admin');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('Signing in...');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [devStatus, setDevStatus] = useState(DEFAULT_DEVELOPER_CONTROLS);

  const [brandLoaded, setBrandLoaded] = useState(false);

  // Single-website multi-Supabase school selector (NEVER shows school name/logo before login)
  const [schoolCodeInput, setSchoolCodeInput] = useState('');
  const [connectedSchool, setConnectedSchool] = useState(null); // { client_code, has_custom_db, status }
  const [connectingSchool, setConnectingSchool] = useState(false);
  const [schoolMsg, setSchoolMsg] = useState('');

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [uniqueId, setUniqueId] = useState('');
  const [dob, setDob] = useState('');

  const connectSchoolCode = async (rawCode, silent = false) => {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      if (!silent) setErrorMsg('Please enter your School Code first.');
      return null;
    }
    setConnectingSchool(true);
    setSchoolMsg('');
    if (!silent) setErrorMsg('');
    try {
      const res = await resolveSchoolByCode(code);
      if (!res.found || !res.license) {
        if (!silent) setErrorMsg(res.error || 'School Code not found.');
        return null;
      }
      const conn = setActiveSchoolConnection({
        client_code: res.client_code,
        supabase_url: res.hasCustomDb ? res.license.supabase_url : '',
        supabase_anon_key: res.hasCustomDb ? res.license.supabase_anon_key : '',
      });
      const stateObj = {
        client_code: res.client_code,
        has_custom_db: Boolean(conn?.has_custom_db),
        status: res.status || 'active',
        expiry_date: res.license.expiry_date || '',
      };
      setConnectedSchool(stateObj);
      setSchoolCodeInput(res.client_code);
      setDevStatus((prev) => ({
        ...prev,
        client_code: res.client_code,
        license_status: res.status || prev.license_status,
        license_expiry: res.license.expiry_date || prev.license_expiry,
      }));
      setSchoolMsg(
        res.hasCustomDb
          ? `Connected to private server (${res.client_code})`
          : `School Code verified (${res.client_code})`
      );
      return stateObj;
    } catch (err) {
      if (!silent) setErrorMsg(err?.message || 'Could not connect to School Code.');
      return null;
    } finally {
      setConnectingSchool(false);
    }
  };

  const handleSwitchSchool = () => {
    clearActiveSchoolConnection();
    try { localStorage.removeItem('school_brand_cache'); } catch (_) {}
    setConnectedSchool(null);
    setSchoolCodeInput('');
    setSchoolMsg('');
    setErrorMsg('');
  };

  const ensureSchoolConnectedIfEntered = async () => {
    const typed = schoolCodeInput.trim().toUpperCase();
    if (typed && (!connectedSchool || connectedSchool.client_code !== typed)) {
      const res = await connectSchoolCode(typed, false);
      if (!res) return { ok: false };
      if (String(res.status || '').toLowerCase() === 'suspended') {
        setErrorMsg('This school portal is currently suspended. Contact your software provider.');
        return { ok: false };
      }
      return { ok: true, school: res };
    }
    if (connectedSchool && String(connectedSchool.status || '').toLowerCase() === 'suspended') {
      setErrorMsg('This school portal is currently suspended. Contact your software provider.');
      return { ok: false };
    }
    return { ok: true, school: connectedSchool };
  };

  useEffect(() => {
    let isMounted = true;
    router.prefetch('/');

    if (typeof window !== 'undefined') {
      const localTeacher = localStorage.getItem('teacher_session');
      const localStudent = localStorage.getItem('student_session');
      if (localTeacher || localStudent) {
        router.replace('/');
        return;
      }
    }

    // Load global Owner software brand immediately (never school brand on login!)
    loadDeveloperControls()
      .then((devRes) => {
        if (isMounted && devRes?.config) {
          setDevStatus((prev) => ({
            ...devRes.config,
            license_status: connectedSchool?.status || devRes.config.license_status,
          }));
        }
      })
      .finally(() => {
        if (isMounted) setBrandLoaded(true);
      });

    // Auto-connect from ?school=CODE link or saved local connection
    const initSchoolRouting = async () => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const urlCode = params.get('school')?.trim().toUpperCase();
      if (urlCode) {
        await connectSchoolCode(urlCode, false);
      } else {
        const existing = getActiveSchoolConnection();
        if (existing?.client_code && isMounted) {
          setConnectedSchool({
            client_code: existing.client_code,
            has_custom_db: existing.has_custom_db,
            status: 'active',
          });
          setSchoolCodeInput(existing.client_code);
          // Refresh status silently without flashing errors
          resolveSchoolByCode(existing.client_code).then((r) => {
            if (isMounted && r.found && r.license) {
              setConnectedSchool({
                client_code: r.client_code,
                has_custom_db: r.hasCustomDb,
                status: r.status || 'active',
                expiry_date: r.license.expiry_date || '',
              });
              setDevStatus((prev) => ({
                ...prev,
                client_code: r.client_code,
                license_status: r.status || prev.license_status,
                license_expiry: r.license.expiry_date || prev.license_expiry,
              }));
            }
          }).catch(() => {});
        }
      }

      if (!isSupabaseConfigured && !getActiveSchoolConnection()?.has_custom_db) {
        if (isMounted) setBrandLoaded(true);
        return;
      }

      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && isMounted) {
          router.replace('/');
        }
      } catch (_) {}
    };

    initSchoolRouting();

    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleTeacherLogin = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    setLoadingText('Verifying...');
    setErrorMsg('');
    try {
      const gate = await ensureSchoolConnectedIfEntered();
      if (!gate.ok) {
        setIsLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from('staff')
        .select('*')
        .eq('phone', phone.trim())
        .eq('password', password.trim())
        .maybeSingle();

      if (error || !data) {
        setErrorMsg('মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়!');
        setIsLoading(false);
        return;
      }

      if (data.status && String(data.status).trim().toLowerCase() !== 'active') {
        setErrorMsg('আপনার অ্যাকাউন্টটি নিষ্ক্রিয় রয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।');
        setIsLoading(false);
        return;
      }

      localStorage.removeItem('student_session');
      localStorage.setItem('teacher_session', JSON.stringify(data));
      setLoadingText('Opening Portal...');
      router.replace('/');
    } catch (_) {
      setErrorMsg('লগইন প্রক্রিয়ায় সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।');
      setIsLoading(false);
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    setLoadingText('Signing in...');
    setErrorMsg('');
    try {
      const gate = await ensureSchoolConnectedIfEntered();
      if (!gate.ok) {
        setIsLoading(false);
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: adminPassword.trim(),
      });
      if (error) {
        setErrorMsg('ভুল অ্যাডমিন ইমেইল অথবা পাসওয়ার্ড!');
        setIsLoading(false);
        return;
      }
      localStorage.removeItem('teacher_session');
      localStorage.removeItem('student_session');
      setLoadingText('Opening Dashboard...');
      router.replace('/');
    } catch (_) {
      setErrorMsg('লগইন সম্পন্ন করা সম্ভব হয়নি।');
      setIsLoading(false);
    }
  };

  const handleStudentLogin = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    setLoadingText('Verifying...');
    setErrorMsg('');
    try {
      const gate = await ensureSchoolConnectedIfEntered();
      if (!gate.ok) {
        setIsLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('unique_id', uniqueId.trim())
        .eq('dob', dob)
        .maybeSingle();

      if (error || !data) {
        setErrorMsg('ইউনিক আইডি অথবা জন্মতারিখ সঠিক নয়!');
        setIsLoading(false);
        return;
      }

      if (data.status && String(data.status).trim().toLowerCase() !== 'active') {
        setErrorMsg('এই শিক্ষার্থীর প্রোফাইলটি বর্তমানে সক্রিয় নেই।');
        setIsLoading(false);
        return;
      }

      localStorage.removeItem('teacher_session');
      localStorage.setItem('student_session', JSON.stringify(data));
      setLoadingText('Opening Portal...');
      router.replace('/');
    } catch (_) {
      setErrorMsg('লগইন ব্যর্থ হয়েছে। তথ্য যাচাই করুন।');
      setIsLoading(false);
    }
  };

  const roles = [
    { id: 'admin', label: 'Admin', icon: ShieldCheck },
    { id: 'teacher', label: 'Teacher', icon: Briefcase },
    { id: 'student', label: 'Student', icon: GraduationCap },
  ];
  const activeRoleIdx = roles.findIndex((r) => r.id === loginType);

  const renderFormContent = () => (
    <div className="w-full">
      <div className="mb-4">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">Sign in to your portal</h2>
        <p className="text-xs text-ink-muted mt-1">Connect with your School Code &amp; select your role</p>
      </div>

      {/* Silent School Code Selector (routes single website to each school's own DB) */}
      <div className="mb-4">
        {connectedSchool ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-accent-soft/70 border border-accent/25 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink min-w-0">
              <CheckCircle2 size={14} className="text-accent shrink-0" />
              <span className="truncate">
                School Code: <strong className="font-mono text-accent">{connectedSchool.client_code}</strong>
              </span>
              {connectedSchool.has_custom_db && (
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-bold uppercase shrink-0">
                  Private DB
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={handleSwitchSchool}
              className="text-[11px] font-bold text-accent hover:underline shrink-0"
            >
              Change
            </button>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Building2 className="absolute left-3 top-2.5 text-ink-muted" size={14} />
                <input
                  type="text"
                  placeholder="School Code (e.g. IMS-2026-AB12)"
                  value={schoolCodeInput}
                  onChange={(e) => setSchoolCodeInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      connectSchoolCode(schoolCodeInput);
                    }
                  }}
                  className="input-editorial pl-9 py-2 text-xs font-mono uppercase"
                />
              </div>
              <button
                type="button"
                disabled={connectingSchool || !schoolCodeInput.trim()}
                onClick={() => connectSchoolCode(schoolCodeInput)}
                className="btn-outline-forest px-3.5 py-2 text-xs font-semibold shrink-0 disabled:opacity-50 inline-flex items-center gap-1"
              >
                {connectingSchool ? <Loader2 size={13} className="animate-spin" /> : null}
                Connect
              </button>
            </div>
            {schoolMsg && <p className="text-[10.5px] text-emerald-700 font-medium px-1">{schoolMsg}</p>}
          </div>
        )}
      </div>

      {/* Sliding Role Switcher */}
      <div className="relative grid grid-cols-3 bg-surface-muted p-1 rounded-xl mb-5 border border-line-subtle">
        <span
          aria-hidden="true"
          className="sliding-pill-indicator absolute top-1 bottom-1 left-1 rounded-lg bg-surface border border-line-subtle shadow-sm pointer-events-none"
          style={{
            width: 'calc((100% - 8px) / 3)',
            transform: `translate3d(${activeRoleIdx * 100}%, 0, 0)`,
          }}
        />
        {roles.map((role) => {
          const Icon = role.icon;
          const active = loginType === role.id;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => {
                setLoginType(role.id);
                setErrorMsg('');
                setShowPass(false);
              }}
              className={`relative z-10 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                active ? 'text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Icon size={14} className={active ? 'text-accent' : ''} />
              {role.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold mb-4 flex items-center gap-2"
        >
          <AlertCircle size={15} className="shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loginType === 'admin' && (
        <form onSubmit={handleAdminLogin} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="text-xs font-semibold text-ink-secondary block mb-1.5">
              Admin Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 text-ink-muted" size={15} />
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                placeholder="admin@school.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-editorial pl-10"
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="admin-password" className="text-xs font-semibold text-ink-secondary block mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 text-ink-muted" size={15} />
              <input
                id="admin-password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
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
            className="btn-primary w-full py-3 text-sm flex justify-center items-center gap-2 mt-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="animate-spin" size={16} />
                <span>{loadingText}</span>
              </>
            ) : (
              <>
                <span>Continue as Admin</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </form>
      )}

      {loginType === 'teacher' && (
        <form onSubmit={handleTeacherLogin} className="space-y-4">
          <div>
            <label htmlFor="teacher-phone" className="text-xs font-semibold text-ink-secondary block mb-1.5">
              Registered Mobile Number
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3 text-ink-muted" size={15} />
              <input
                id="teacher-phone"
                type="tel"
                autoComplete="tel"
                placeholder="10-digit mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-editorial pl-10 font-mono"
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="teacher-password" className="text-xs font-semibold text-ink-secondary block mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 text-ink-muted" size={15} />
              <input
                id="teacher-password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
            className="btn-primary w-full py-3 text-sm flex justify-center items-center gap-2 mt-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="animate-spin" size={16} />
                <span>{loadingText}</span>
              </>
            ) : (
              <>
                <span>Continue as Teacher</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </form>
      )}

      {loginType === 'student' && (
        <form onSubmit={handleStudentLogin} className="space-y-4">
          <div>
            <label htmlFor="student-uid" className="text-xs font-semibold text-ink-secondary block mb-1.5">
              Student Unique ID
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 text-ink-muted" size={15} />
              <input
                id="student-uid"
                type="text"
                placeholder="e.g. 99998"
                value={uniqueId}
                onChange={(e) => setUniqueId(e.target.value)}
                className="input-editorial pl-10 font-mono"
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="student-dob" className="text-xs font-semibold text-ink-secondary block mb-1.5">
              Date of Birth
            </label>
            <input
              id="student-dob"
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="input-editorial"
              required
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full py-3 text-sm flex justify-center items-center gap-2 mt-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="animate-spin" size={16} />
                <span>{loadingText}</span>
              </>
            ) : (
              <>
                <span>Continue as Student</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </form>
      )}

      {(devStatus?.maintenance_mode ||
        getEffectiveLicenseStatus(devStatus) === 'suspended' ||
        getEffectiveLicenseStatus(devStatus) === 'pending_activation') && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-300 text-amber-950 px-3.5 py-2.5 rounded-xl text-[11.5px] font-medium mb-4 flex items-start gap-2"
        >
          <AlertTriangle size={15} className="shrink-0 text-amber-700 mt-0.5" />
          <div>
            <p className="font-bold">
              {devStatus.maintenance_mode
                ? 'Maintenance Mode Active'
                : getEffectiveLicenseStatus(devStatus) === 'pending_activation'
                  ? 'License Activation Required'
                  : 'License Suspended'}
            </p>
            <p className="text-amber-900/80 mt-0.5">
              {devStatus.maintenance_mode
                ? devStatus.maintenance_message
                : getEffectiveLicenseStatus(devStatus) === 'pending_activation'
                  ? 'Please activate your school portal using the License Key provided after registration.'
                  : 'Portal is temporarily paused. All school data is 100% safe. Contact your software provider to renew.'}
            </p>
          </div>
        </div>
      )}

      <div className="mt-6 pt-4 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted font-medium">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-accent" />
          <span>Role-based encrypted access</span>
        </span>
        <Link
          href="/activate"
          className="inline-flex items-center gap-1 text-ink-muted hover:text-accent font-semibold transition"
        >
          <KeyRound size={12} />
          <span>Activate License</span>
        </Link>
      </div>
    </div>
  );

  const softwareName = devStatus?.software_name || 'i MS School ERP';
  const softwareLogo = devStatus?.software_logo_url || '';
  const softwareTagline =
    devStatus?.software_tagline ||
    'Unified cloud platform for attendance, fee billing, exams, and student records.';

  return (
    <div className="min-h-[100dvh] auth-canvas flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-ink">
      <div className={`w-full ${isMobileView ? 'max-w-[420px]' : 'max-w-4xl'} flex flex-wrap items-center justify-between gap-2 mb-4`}>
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
        <div className="w-full max-w-[420px] editorial-panel rounded-2xl overflow-hidden shadow-elevated animate-fade-in">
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
                <h1 className="font-bold tracking-tight text-base text-white truncate">
                  {softwareName}
                </h1>
              )}
              <p className="text-[11px] text-slate-300/80 truncate mt-0.5">
                {softwareTagline}
              </p>
            </div>
          </div>

          <div className="bg-surface p-5 sm:p-6">
            {renderFormContent()}
          </div>
        </div>
      ) : (
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 editorial-panel rounded-2xl overflow-hidden shadow-elevated animate-fade-in">
          {/* Left Software Brand Panel (School name & logo appear AFTER login) */}
          <div className="md:col-span-5 bg-[#0E1F1C] text-white p-8 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-16 w-52 h-52 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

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
                  <h1 className="text-2xl font-bold tracking-tight leading-snug text-white">
                    {softwareName}
                  </h1>
                )}

                <p className="text-xs text-slate-300/75 mt-2 leading-relaxed">
                  {softwareTagline}
                </p>

                <div className="flex flex-wrap gap-1.5 mt-4">
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-teal-500/20 text-teal-200 border border-teal-400/25">
                    Cloud School ERP
                  </span>
                  <span className="text-[10px] font-semibold px-2.5 py-1 rounded-md bg-white/10 text-slate-200">
                    Multi-Role Portal
                  </span>
                </div>
              </div>

              <ul className="space-y-2 text-xs text-slate-200/85 pt-2">
                {['Smart Barcode Attendance', 'Fee Receipts & UPI Verification', 'Marksheets, Admit & ID Cards'].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-teal-400 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative z-10 pt-6 mt-8 border-t border-white/10 space-y-2 text-xs text-slate-300/80">
              {devStatus?.dev_support_name && (
                <p className="text-[11px] font-semibold text-teal-200/90">
                  Powered by {devStatus.dev_support_name}
                </p>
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

          {/* Right Form Panel */}
          <div className="md:col-span-7 bg-surface p-7 sm:p-10 flex items-center">
            {renderFormContent()}
          </div>
        </div>
      )}
    </div>
  );
}
