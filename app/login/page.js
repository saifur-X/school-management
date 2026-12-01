'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';
import {
  School, User, Lock, Phone, Mail, Loader2, ShieldCheck,
  GraduationCap, Briefcase, AlertCircle, Calendar, Sparkles, ArrowRight, Eye, EyeOff,
} from 'lucide-react';

export default function Login() {
  const router = useRouter();

  const [loginType, setLoginType] = useState('admin');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [schoolBrand, setSchoolBrand] = useState({ school_name: '', logo_url: '' });

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [uniqueId, setUniqueId] = useState('');
  const [dob, setDob] = useState('');

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      // Load school branding if available
      try {
        const { data } = await supabase
          .from('school_settings')
          .select('school_name, logo_url')
          .eq('id', 1)
          .maybeSingle();
        if (data && isMounted) setSchoolBrand(data);
      } catch (_) {}

      // Session redirect check (Fixed: now includes teacher_session!)
      try {
        const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(null), 900));
        const res = await Promise.race([supabase.auth.getSession(), timeoutPromise]);
        const session = res?.data?.session;
        const localTeacher = typeof window !== 'undefined' ? localStorage.getItem('teacher_session') : null;
        const localStudent = typeof window !== 'undefined' ? localStorage.getItem('student_session') : null;

        if ((session || localTeacher || localStudent) && isMounted) {
          router.replace('/');
        }
      } catch (err) {
        console.error('Session check error:', err);
      }
    };
    init();
    return () => {
      isMounted = false;
    };
  }, [router]);

  const handleTeacherLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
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

      localStorage.setItem('teacher_session', JSON.stringify(data));
      router.replace('/');
    } catch (_) {
      setErrorMsg('লগইন প্রক্রিয়ায় সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।');
    }
    setIsLoading(false);
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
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
      router.replace('/');
    } catch (_) {
      setErrorMsg('লগইন সম্পন্ন করা সম্ভব হয়নি।');
    }
    setIsLoading(false);
  };

  const handleStudentLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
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

      localStorage.setItem('student_session', JSON.stringify(data));
      router.replace('/');
    } catch (_) {
      setErrorMsg('লগইন ব্যর্থ হয়েছে। তথ্য যাচাই করুন।');
    }
    setIsLoading(false);
  };

  const roleConfig = {
    admin: {
      glow: 'from-indigo-600/20 via-blue-600/10 to-transparent',
      badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
      tabActive: 'bg-indigo-600 text-white shadow-glow-indigo',
      button: 'bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-600 hover:brightness-110 shadow-glow-indigo',
      ring: 'focus:border-indigo-500 focus:ring-indigo-500/20',
    },
    teacher: {
      glow: 'from-purple-600/20 via-fuchsia-600/10 to-transparent',
      badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
      tabActive: 'bg-purple-600 text-white shadow-[0_0_20px_-4px_rgba(147,51,234,0.5)]',
      button: 'bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:brightness-110 shadow-[0_0_24px_-4px_rgba(147,51,234,0.5)]',
      ring: 'focus:border-purple-500 focus:ring-purple-500/20',
    },
    student: {
      glow: 'from-emerald-600/20 via-teal-600/10 to-transparent',
      badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      tabActive: 'bg-emerald-600 text-white shadow-glow-emerald',
      button: 'bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-110 shadow-glow-emerald',
      ring: 'focus:border-emerald-500 focus:ring-emerald-500/20',
    },
  }[loginType];

  return (
    <div className="min-h-screen ambient-mesh flex items-center justify-center p-4 font-sans text-slate-100 relative overflow-hidden">
      {/* Subtle role-reactive ambient halo */}
      <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-gradient-radial ${roleConfig.glow} blur-3xl pointer-events-none transition-all duration-500`} />

      <div className="glass-panel rounded-3xl p-7 sm:p-9 w-full max-w-md relative z-10 animate-fade-in">
        {/* School Logo & Title */}
        <div className="text-center mb-7">
          {schoolBrand.logo_url ? (
            <img
              src={schoolBrand.logo_url}
              alt="School Logo"
              className="w-16 h-16 mx-auto mb-3.5 rounded-2xl bg-white p-1.5 object-contain shadow-lg border border-white/20"
            />
          ) : (
            <div className="w-14 h-14 mx-auto mb-3.5 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 shadow-glow-indigo flex items-center justify-center">
              <School size={28} className="text-white" />
            </div>
          )}

          <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border mb-2 text-[10px] font-bold tracking-widest uppercase ${roleConfig.badge}`}>
            <Sparkles size={11} />
            {schoolBrand.school_name || 'EduAdmin Pro Portal'}
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">স্বাগতম</h1>
          <p className="text-xs text-slate-400 mt-1">আপনার রোল সিলেক্ট করে সুরক্ষিতভাবে লগইন করুন</p>
        </div>

        {/* Role Switcher */}
        <div className="grid grid-cols-3 bg-[#070b16] p-1 rounded-2xl mb-6 border border-white/[0.08] gap-1">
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
                className={`py-2.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                  active ? roleConfig.tabActive : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon size={14} /> {role.label}
              </button>
            );
          })}
        </div>

        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 px-3.5 py-2.5 rounded-xl text-xs font-semibold mb-5 flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Admin Form */}
        {loginType === 'admin' && (
          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block mb-1.5">
                অ্যাডমিন ইমেইল
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 text-slate-500" size={16} />
                <input
                  type="email"
                  placeholder="admin@school.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`input-premium pl-10 ${roleConfig.ring}`}
                  required
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block mb-1.5">
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 text-slate-500" size={16} />
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className={`input-premium pl-10 pr-10 ${roleConfig.ring}`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 p-0.5"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full py-3 rounded-xl font-bold text-sm text-white transition flex justify-center items-center gap-2 mt-2 ${roleConfig.button}`}
            >
              {isLoading ? <Loader2 className="animate-spin" size={18} /> : <><span>Admin Login</span><ArrowRight size={15} /></>}
            </button>
          </form>
        )}

        {/* Teacher Form */}
        {loginType === 'teacher' && (
          <form onSubmit={handleTeacherLogin} className="space-y-4">
            <div>
              <label className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block mb-1.5">
                মোবাইল নম্বর
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-3 text-slate-500" size={16} />
                <input
                  type="text"
                  placeholder="98XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`input-premium pl-10 font-mono ${roleConfig.ring}`}
                  required
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block mb-1.5">
                অ্যাসাইন করা পাসওয়ার্ড
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 text-slate-500" size={16} />
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`input-premium pl-10 pr-10 ${roleConfig.ring}`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 p-0.5"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full py-3 rounded-xl font-bold text-sm text-white transition flex justify-center items-center gap-2 mt-2 ${roleConfig.button}`}
            >
              {isLoading ? <Loader2 className="animate-spin" size={18} /> : <><span>Teacher Login</span><ArrowRight size={15} /></>}
            </button>
          </form>
        )}

        {/* Student Form */}
        {loginType === 'student' && (
          <form onSubmit={handleStudentLogin} className="space-y-4">
            <div>
              <label className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block mb-1.5">
                Student Unique ID
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3 text-slate-500" size={16} />
                <input
                  type="text"
                  placeholder="e.g. 99999"
                  value={uniqueId}
                  onChange={(e) => setUniqueId(e.target.value)}
                  className={`input-premium pl-10 font-mono ${roleConfig.ring}`}
                  required
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block mb-1.5">
                জন্মতারিখ (DOB)
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-3 text-slate-500" size={16} />
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className={`input-premium pl-10 ${roleConfig.ring}`}
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full py-3 rounded-xl font-bold text-sm text-white transition flex justify-center items-center gap-2 mt-2 ${roleConfig.button}`}
            >
              {isLoading ? <Loader2 className="animate-spin" size={18} /> : <><span>Student Portal Login</span><ArrowRight size={15} /></>}
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-white/[0.08] text-center flex items-center justify-center gap-1.5 text-[11px] text-slate-500 font-medium">
          <ShieldCheck size={13} className="text-emerald-500" />
          Protected Role-Based School Session
        </div>
      </div>
    </div>
  );
}
