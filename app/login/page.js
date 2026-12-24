'use client';

import { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { normalizeImageUrl, handleImgError } from '../../lib/imageUrl';
import { useRouter } from 'next/navigation';
import {
  School, User, Lock, Phone, Mail, Loader2, ShieldCheck,
  GraduationCap, Briefcase, AlertCircle, ArrowRight, Eye, EyeOff,
  MapPin, PhoneCall, CheckCircle2, AlertTriangle, KeyRound,
} from 'lucide-react';
import Link from 'next/link';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import ThemeToggle from '../../components/ThemeToggle';
import {
  loadDeveloperControls,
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

  const [schoolLoaded, setSchoolLoaded] = useState(false);
  const [schoolBrand, setSchoolBrand] = useState({
    school_name: '', logo_url: '', address: '', phone: '', board: '', estd_year: '',
  });

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [uniqueId, setUniqueId] = useState('');
  const [dob, setDob] = useState('');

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

      try {
        const cachedBrand = localStorage.getItem('school_brand_cache');
        if (cachedBrand) {
          setSchoolBrand(JSON.parse(cachedBrand));
          setSchoolLoaded(true);
        }
      } catch (_) {}
    }

    if (!isSupabaseConfigured) {
      setSchoolLoaded(true);
      return;
    }

    const checkAdminSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && isMounted) {
          router.replace('/');
        }
      } catch (_) {}
    };

    const loadBrand = async () => {
      try {
        const [{ data }, devRes] = await Promise.all([
          supabase
            .from('school_settings')
            .select('school_name, logo_url, address, phone, board, estd_year')
            .eq('id', 1)
            .maybeSingle(),
          loadDeveloperControls(),
        ]);
        if (isMounted) {
          if (data) {
            setSchoolBrand(data);
            try {
              localStorage.setItem('school_brand_cache', JSON.stringify(data));
            } catch (_) {}
          }
          if (devRes?.config) setDevStatus(devRes.config);
          setSchoolLoaded(true);
        }
      } catch (_) {
        if (isMounted) setSchoolLoaded(true);
      }
    };

    checkAdminSession();
    loadBrand();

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
      <div className="mb-5">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">Sign in to your portal</h2>
        <p className="text-xs text-ink-muted mt-1">Select your role to continue securely</p>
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

  return (
    <div className="min-h-[100dvh] auth-canvas flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-ink">
      <div className={`w-full ${isMobileView ? 'max-w-[420px]' : 'max-w-4xl'} flex flex-wrap items-center justify-between gap-2 mb-4`}>
        <div className="inline-flex items-center gap-2 text-xs font-bold text-ink">
          <span className="w-7 h-7 rounded-lg bg-[#0E1F1C] text-white flex items-center justify-center">
            <School size={14} className="text-teal-300" />
          </span>
          <span className="tracking-tight">i MS Portal</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} compact />
        </div>
      </div>

      {isMobileView ? (
        <div className="w-full max-w-[420px] editorial-panel rounded-2xl overflow-hidden shadow-elevated animate-fade-in">
          <div className="bg-[#0E1F1C] text-white px-5 py-4 flex items-center gap-3.5 border-b border-teal-500/30">
            {schoolBrand.logo_url ? (
              <img
                src={normalizeImageUrl(schoolBrand.logo_url, 500)}
                referrerPolicy="no-referrer"
                onError={handleImgError(schoolBrand.logo_url, false)}
                alt="School Logo"
                className="w-11 h-11 rounded-xl bg-white p-1 object-contain shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 text-teal-300 flex items-center justify-center shrink-0">
                <School size={21} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              {!schoolLoaded ? (
                <div className="h-4 w-36 bg-white/15 rounded animate-pulse" />
              ) : (
                <h1 className="font-bold tracking-tight text-base text-white truncate">
                  {schoolBrand.school_name || 'i MS School Management'}
                </h1>
              )}
              {schoolBrand.address && (
                <p className="text-[11px] text-slate-300/80 truncate mt-0.5 flex items-center gap-1">
                  <MapPin size={10} className="text-teal-400 shrink-0" />
                  <span className="truncate">{schoolBrand.address}</span>
                </p>
              )}
            </div>
          </div>

          <div className="bg-surface p-5 sm:p-6">
            {renderFormContent()}
          </div>
        </div>
      ) : (
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 editorial-panel rounded-2xl overflow-hidden shadow-elevated animate-fade-in">
          {/* Left Institutional Identity Panel */}
          <div className="md:col-span-5 bg-[#0E1F1C] text-white p-8 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-16 w-52 h-52 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

            <div className="relative z-10 space-y-6">
              {schoolBrand.logo_url ? (
                <img
                  src={normalizeImageUrl(schoolBrand.logo_url, 500)}
                  referrerPolicy="no-referrer"
                  onError={handleImgError(schoolBrand.logo_url, false)}
                  alt="School Logo"
                  className="w-14 h-14 rounded-2xl bg-white p-1.5 object-contain shadow-md"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 text-teal-300 flex items-center justify-center">
                  <School size={26} />
                </div>
              )}

              <div>
                {!schoolLoaded ? (
                  <div className="space-y-2">
                    <div className="h-6 w-48 bg-white/15 rounded-lg animate-pulse" />
                    <div className="h-3.5 w-32 bg-white/10 rounded-lg animate-pulse" />
                  </div>
                ) : (
                  <h1 className="text-2xl font-bold tracking-tight leading-snug text-white">
                    {schoolBrand.school_name || 'i MS School ERP'}
                  </h1>
                )}

                <p className="text-xs text-slate-300/75 mt-2 leading-relaxed">
                  Unified academic &amp; administrative platform for attendance, billing, exams, and student records.
                </p>

                {(schoolBrand.board || schoolBrand.estd_year) && (
                  <div className="flex flex-wrap gap-1.5 mt-4">
                    {schoolBrand.board && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md bg-teal-500/20 text-teal-200 border border-teal-400/25">
                        {schoolBrand.board}
                      </span>
                    )}
                    {schoolBrand.estd_year && (
                      <span className="text-[10px] font-semibold px-2.5 py-1 rounded-md bg-white/10 text-slate-200">
                        Estd. {schoolBrand.estd_year}
                      </span>
                    )}
                  </div>
                )}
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
              {schoolBrand.address && (
                <p className="flex items-start gap-2">
                  <MapPin size={13} className="text-teal-400 shrink-0 mt-0.5" />
                  <span>{schoolBrand.address}</span>
                </p>
              )}
              {schoolBrand.phone && (
                <p className="flex items-center gap-2 font-mono">
                  <PhoneCall size={13} className="text-teal-400 shrink-0" />
                  <span>{schoolBrand.phone}</span>
                </p>
              )}
              {!schoolBrand.address && !schoolBrand.phone && (
                <p className="text-[11px] text-slate-400">Official Cloud School Management Portal</p>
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
