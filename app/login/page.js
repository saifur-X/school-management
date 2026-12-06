'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { normalizeImageUrl, handleImgError } from '../../lib/imageUrl';
import { useRouter } from 'next/navigation';
import {
  School, User, Lock, Phone, Mail, Loader2, ShieldCheck,
  GraduationCap, Briefcase, AlertCircle, Calendar, ArrowRight, Eye, EyeOff, MapPin, PhoneCall,
} from 'lucide-react';
import ViewModeToggle, { useViewMode } from '../../components/ViewModeToggle';
import ThemeToggle from '../../components/ThemeToggle';

export default function Login() {
  const router = useRouter();
  const { viewMode, setViewMode, isMobileView } = useViewMode();

  const [loginType, setLoginType] = useState('admin');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('Logging in...');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPass, setShowPass] = useState(false);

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

    // Preload Dashboard bundle immediately so post-login redirect is instant
    router.prefetch('/');

    // Instant local session check (0ms redirect if already logged in as Teacher/Student)
    if (typeof window !== 'undefined') {
      const localTeacher = localStorage.getItem('teacher_session');
      const localStudent = localStorage.getItem('student_session');
      if (localTeacher || localStudent) {
        router.replace('/');
        return;
      }

      // Instant school branding from local cache while refreshing in background
      try {
        const cachedBrand = localStorage.getItem('school_brand_cache');
        if (cachedBrand) {
          setSchoolBrand(JSON.parse(cachedBrand));
          setSchoolLoaded(true);
        }
      } catch (_) {}
    }

    // Run session check & school brand refresh in parallel (non-blocking)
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
        const { data } = await supabase
          .from('school_settings')
          .select('school_name, logo_url, address, phone, board, estd_year')
          .eq('id', 1)
          .maybeSingle();
        if (isMounted) {
          if (data) {
            setSchoolBrand(data);
            try {
              localStorage.setItem('school_brand_cache', JSON.stringify(data));
            } catch (_) {}
          }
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
      return;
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
      return;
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
      return;
    } catch (_) {
      setErrorMsg('লগইন ব্যর্থ হয়েছে। তথ্য যাচাই করুন।');
      setIsLoading(false);
    }
  };

  const renderFormContent = () => (
    <div className="w-full">
      <div className="mb-4 sm:mb-5">
        <h2 className="font-sans tracking-tight text-xl sm:text-2xl font-bold text-[#0F172A]">স্বাগতম</h2>
        <p className="text-xs text-[#475569] mt-0.5">আপনার রোল সিলেক্ট করে লগইন করুন</p>
      </div>

      {/* Role Switcher */}
      <div className="grid grid-cols-3 bg-[#EDF2F7] p-1 rounded-full mb-4 sm:mb-5 border border-[#0F172A]/10 gap-1">
        {[
          { id: 'admin', label: 'Admin', icon: ShieldCheck },
          { id: 'teacher', label: 'Teacher', icon: Briefcase },
          { id: 'student', label: 'Student', icon: GraduationCap },
        ].map((role) => {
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
              className={`py-2 rounded-full text-xs font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                active
                  ? 'bg-[#0F172A] text-[#FFFFFF] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Icon size={13} className={active ? 'text-[#2563EB]' : ''} />
              {role.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-2xl text-xs font-semibold mb-4 flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Admin Form */}
      {loginType === 'admin' && (
        <form onSubmit={handleAdminLogin} className="space-y-3.5">
          <div>
            <label className="text-[11px] font-bold text-[#0F172A] block mb-1">অ্যাডমিন ইমেইল</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 text-[#64748B]" size={15} />
              <input
                type="email"
                placeholder="ইমেইল লিখুন"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-editorial pl-10"
                required
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#0F172A] block mb-1">পাসওয়ার্ড</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 text-[#64748B]" size={15} />
              <input
                type={showPass ? 'text' : 'password'}
                placeholder="পাসওয়ার্ড লিখুন"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="input-editorial pl-10 pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#0F172A] p-0.5"
              >
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={isLoading} className="btn-pink w-full py-3 text-sm flex justify-center items-center gap-2 mt-1">
            {isLoading ? <><Loader2 className="animate-spin" size={16} /><span>{loadingText}</span></> : <><span>Admin Login</span><ArrowRight size={15} /></>}
          </button>
        </form>
      )}

      {/* Teacher Form */}
      {loginType === 'teacher' && (
        <form onSubmit={handleTeacherLogin} className="space-y-3.5">
          <div>
            <label className="text-[11px] font-bold text-[#0F172A] block mb-1">মোবাইল নম্বর</label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3 text-[#64748B]" size={15} />
              <input
                type="text"
                placeholder="রেজিস্টার্ড মোবাইল নম্বর"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-editorial pl-10 font-mono"
                required
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#0F172A] block mb-1">পাসওয়ার্ড</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 text-[#64748B]" size={15} />
              <input
                type={showPass ? 'text' : 'password'}
                placeholder="পাসওয়ার্ড লিখুন"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-editorial pl-10 pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#0F172A] p-0.5"
              >
                {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={isLoading} className="btn-pink w-full py-3 text-sm flex justify-center items-center gap-2 mt-1">
            {isLoading ? <><Loader2 className="animate-spin" size={16} /><span>{loadingText}</span></> : <><span>Teacher Login</span><ArrowRight size={15} /></>}
          </button>
        </form>
      )}

      {/* Student Form */}
      {loginType === 'student' && (
        <form onSubmit={handleStudentLogin} className="space-y-3.5">
          <div>
            <label className="text-[11px] font-bold text-[#0F172A] block mb-1">Student Unique ID</label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 text-[#64748B]" size={15} />
              <input
                type="text"
                placeholder="ইউনিক আইডি লিখুন"
                value={uniqueId}
                onChange={(e) => setUniqueId(e.target.value)}
                className="input-editorial pl-10 font-mono"
                required
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#0F172A] block mb-1">জন্মতারিখ (DOB)</label>
            <div className="relative">
              <Calendar className="absolute left-3.5 top-3 text-[#64748B]" size={15} />
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="input-editorial pl-10"
                required
              />
            </div>
          </div>
          <button type="submit" disabled={isLoading} className="btn-pink w-full py-3 text-sm flex justify-center items-center gap-2 mt-1">
            {isLoading ? <><Loader2 className="animate-spin" size={16} /><span>{loadingText}</span></> : <><span>Student Login</span><ArrowRight size={15} /></>}
          </button>
        </form>
      )}

      <div className="mt-5 pt-4 border-t border-[#0F172A]/10 text-center flex items-center justify-center gap-1.5 text-[11px] text-[#64748B] font-semibold">
        <ShieldCheck size={13} className="text-[#0F172A]" />
        Secure Role-Based Access
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] cream-canvas flex flex-col items-center justify-center p-4 font-sans text-[#0F172A]">
      {/* Compact Theme & View Mode Switchers */}
      <div className={`w-full ${isMobileView ? 'max-w-[400px]' : 'max-w-3xl'} flex flex-wrap items-center justify-end gap-2 mb-3`}>
        <ThemeToggle compact />
        <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} compact />
      </div>

      {isMobileView ? (
        /* ==================== MOBILE IDEAL COMPACT CARD ==================== */
        <div className="w-full max-w-[400px] editorial-panel rounded-3xl overflow-hidden shadow-editorial-lg animate-fade-in">
          {/* Sleek Compact Forest Green School Header (No giant text bloat!) */}
          <div className="bg-[#0F172A] text-[#F4F7FB] px-5 py-4 flex items-center gap-3.5 border-b-2 border-[#2563EB]">
            {schoolBrand.logo_url ? (
              <img src={normalizeImageUrl(schoolBrand.logo_url, 500)} referrerPolicy="no-referrer" onError={handleImgError(schoolBrand.logo_url, false)} alt="School Logo" className="w-11 h-11 rounded-2xl bg-[#FFFFFF] p-1 object-contain shrink-0" />
            ) : (
              <div className="w-11 h-11 rounded-2xl bg-[#F4F7FB] text-[#0F172A] flex items-center justify-center shrink-0">
                <School size={22} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              {!schoolLoaded ? (
                <div className="h-4 w-36 bg-[#F4F7FB]/20 rounded-full animate-pulse" />
              ) : (
                <h1 className="font-sans tracking-tight font-bold text-base text-[#FFFFFF] truncate">
                  {schoolBrand.school_name || 'i MS'}
                </h1>
              )}
              {schoolBrand.address && (
                <p className="text-[11px] text-[#F4F7FB]/75 truncate mt-0.5 flex items-center gap-1">
                  <MapPin size={10} className="text-[#2563EB] shrink-0" />
                  <span className="truncate">{schoolBrand.address}</span>
                </p>
              )}
            </div>
          </div>

          {/* Crisp Form fits cleanly in 1 phone screen */}
          <div className="bg-[#FFFFFF] p-5">
            {renderFormContent()}
          </div>
        </div>
      ) : (
        /* ==================== DESKTOP IDEAL COMPACT SPLIT CARD ==================== */
        <div className="w-full max-w-3xl overflow-x-auto">
          <div className="min-w-[660px] grid grid-cols-12 editorial-panel rounded-[1.75rem] overflow-hidden shadow-editorial-lg animate-fade-in">
            {/* Left Clean School Identity Panel (Only real school data — zero fake promo bloat) */}
            <div className="col-span-5 bg-[#0F172A] text-[#F4F7FB] p-8 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute -bottom-14 -right-14 w-44 h-44 rounded-full bg-[#2563EB]/20 blur-3xl pointer-events-none" />

              <div className="relative z-10 space-y-5">
                {schoolBrand.logo_url ? (
                  <img src={normalizeImageUrl(schoolBrand.logo_url, 500)} referrerPolicy="no-referrer" onError={handleImgError(schoolBrand.logo_url, false)} alt="School Logo" className="w-14 h-14 rounded-2xl bg-[#FFFFFF] p-1.5 object-contain shadow-md" />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-[#F4F7FB] text-[#0F172A] flex items-center justify-center shadow-md">
                    <School size={28} />
                  </div>
                )}

                <div>
                  {!schoolLoaded ? (
                    <div className="space-y-2">
                      <div className="h-6 w-44 bg-[#F4F7FB]/20 rounded-lg animate-pulse" />
                      <div className="h-3 w-32 bg-[#F4F7FB]/15 rounded-lg animate-pulse" />
                    </div>
                  ) : (
                    <h1 className="font-sans tracking-tight text-2xl font-bold leading-snug text-[#FFFFFF]">
                      {schoolBrand.school_name || 'i MS'}
                    </h1>
                  )}

                  {(schoolBrand.board || schoolBrand.estd_year) && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {schoolBrand.board && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#2563EB] text-white">
                          {schoolBrand.board}
                        </span>
                      )}
                      {schoolBrand.estd_year && (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F4F7FB]/15 text-[#F4F7FB]">
                          Estd. {schoolBrand.estd_year}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="relative z-10 pt-6 border-t border-[#F4F7FB]/15 space-y-2 text-xs text-[#F4F7FB]/80">
                {schoolBrand.address && (
                  <p className="flex items-start gap-2">
                    <MapPin size={13} className="text-[#2563EB] shrink-0 mt-0.5" />
                    <span>{schoolBrand.address}</span>
                  </p>
                )}
                {schoolBrand.phone && (
                  <p className="flex items-center gap-2 font-mono">
                    <PhoneCall size={13} className="text-[#2563EB] shrink-0" />
                    <span>{schoolBrand.phone}</span>
                  </p>
                )}
                {!schoolBrand.address && !schoolBrand.phone && (
                  <p className="text-[11px] text-[#F4F7FB]/60">Official School Management Portal</p>
                )}
              </div>
            </div>

            {/* Right Login Panel */}
            <div className="col-span-7 bg-[#FFFFFF] p-8 flex items-center">
              {renderFormContent()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
