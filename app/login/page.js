'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { useRouter } from 'next/navigation';
import {
  School, User, Lock, Phone, Mail, Loader2, ShieldCheck,
  GraduationCap, Briefcase, AlertCircle, Calendar, Sparkles, ArrowRight, Eye, EyeOff, CheckCircle2,
} from 'lucide-react';

export default function Login() {
  const router = useRouter();

  const [loginType, setLoginType] = useState('admin');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [schoolBrand, setSchoolBrand] = useState({ school_name: '', logo_url: '', address: '' });

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [uniqueId, setUniqueId] = useState('');
  const [dob, setDob] = useState('');

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      try {
        const { data } = await supabase
          .from('school_settings')
          .select('school_name, logo_url, address')
          .eq('id', 1)
          .maybeSingle();
        if (data && isMounted) setSchoolBrand(data);
      } catch (_) {}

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

  return (
    <div className="min-h-screen cream-canvas flex items-center justify-center p-4 sm:p-6 font-sans text-[#16382B]">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 editorial-panel rounded-[2rem] overflow-hidden shadow-editorial-lg animate-fade-in">

        {/* Left Editorial Brand Panel (30% Forest Green + Hot Pink Accents) */}
        <div className="lg:col-span-5 bg-[#16382B] text-[#F6EFE2] p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -bottom-16 -right-16 w-56 h-56 rounded-full bg-[#FF3EA5]/20 blur-3xl pointer-events-none" />
          <div className="absolute top-12 -right-8 w-24 h-24 rounded-full border border-[#F6EFE2]/15 pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-10">
              {schoolBrand.logo_url ? (
                <img src={schoolBrand.logo_url} alt="Logo" className="w-11 h-11 rounded-2xl bg-[#FFFDF8] p-1 object-contain" />
              ) : (
                <div className="w-11 h-11 rounded-2xl bg-[#F6EFE2] text-[#16382B] flex items-center justify-center">
                  <School size={22} />
                </div>
              )}
              <span className="font-serif italic font-bold text-lg tracking-tight text-[#FFFDF8]">
                {schoolBrand.school_name || 'EduAdmin Pro'}
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF3EA5] text-white text-[10px] font-extrabold uppercase tracking-widest mb-4">
              <Sparkles size={11} /> Smart Campus ERP
            </span>

            <h1 className="font-serif text-3xl sm:text-4xl font-bold leading-[1.12] tracking-tight text-[#FFFDF8]">
              Calm, organised,{' '}
              <span className="italic text-[#FF3EA5] underline decoration-[#FF3EA5] decoration-2 underline-offset-4">
                modern
              </span>{' '}
              school management.
            </h1>

            <p className="text-xs sm:text-sm text-[#F6EFE2]/75 mt-4 leading-relaxed">
              Manage admissions, attendance, fee billing, ID cards, and exam transcripts in one unified portal.
            </p>
          </div>

          <div className="mt-10 pt-6 border-t border-[#F6EFE2]/15 space-y-2.5 text-xs text-[#F6EFE2]/85 relative z-10">
            <p className="flex items-center gap-2"><CheckCircle2 size={14} className="text-[#FF3EA5]" /> Instant attendance & 75% tracking</p>
            <p className="flex items-center gap-2"><CheckCircle2 size={14} className="text-[#FF3EA5]" /> Automated marksheets & fee receipts</p>
            <p className="flex items-center gap-2"><CheckCircle2 size={14} className="text-[#FF3EA5]" /> Dedicated Admin, Teacher & Student portals</p>
          </div>
        </div>

        {/* Right Login Form Panel (60% Butter Cream / Warm Ivory) */}
        <div className="lg:col-span-7 bg-[#FFFDF8] p-7 sm:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            <div className="mb-7">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#FF3EA5] mb-1">Portal Access</p>
              <h2 className="font-serif text-3xl font-bold text-[#16382B]">স্বাগতম</h2>
              <p className="text-xs text-[#486357] mt-1">আপনার রোল সিলেক্ট করে সুরক্ষিতভাবে লগইন করুন</p>
            </div>

            {/* Role Pill Switcher */}
            <div className="grid grid-cols-3 bg-[#EFE6D5] p-1.5 rounded-full mb-6 border border-[#16382B]/10 gap-1">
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
                    className={`py-2.5 rounded-full text-xs font-bold transition-all duration-200 flex items-center justify-center gap-1.5 ${
                      active
                        ? 'bg-[#16382B] text-[#FFFDF8] shadow-sm'
                        : 'text-[#486357] hover:text-[#16382B]'
                    }`}
                  >
                    <Icon size={14} className={active ? 'text-[#FF3EA5]' : ''} /> {role.label}
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-2xl text-xs font-semibold mb-5 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Admin Form */}
            {loginType === 'admin' && (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="text-[11px] font-bold text-[#16382B] uppercase tracking-wider block mb-1.5">
                    অ্যাডমিন ইমেইল
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 text-[#647F73]" size={16} />
                    <input type="email" placeholder="admin@school.com" value={email} onChange={(e) => setEmail(e.target.value)} className="input-editorial pl-10" required />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#16382B] uppercase tracking-wider block mb-1.5">
                    পাসওয়ার্ড
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 text-[#647F73]" size={16} />
                    <input
                      type={showPass ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="input-editorial pl-10 pr-10"
                      required
                    />
                    <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-2.5 text-[#647F73] hover:text-[#16382B] p-0.5">
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={isLoading} className="btn-pink w-full py-3.5 text-sm flex justify-center items-center gap-2 mt-2">
                  {isLoading ? <Loader2 className="animate-spin" size={18} /> : <><span>Admin Login</span><ArrowRight size={15} /></>}
                </button>
              </form>
            )}

            {/* Teacher Form */}
            {loginType === 'teacher' && (
              <form onSubmit={handleTeacherLogin} className="space-y-4">
                <div>
                  <label className="text-[11px] font-bold text-[#16382B] uppercase tracking-wider block mb-1.5">
                    মোবাইল নম্বর
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-3 text-[#647F73]" size={16} />
                    <input type="text" placeholder="98XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className="input-editorial pl-10 font-mono" required />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#16382B] uppercase tracking-wider block mb-1.5">
                    অ্যাসাইন করা পাসওয়ার্ড
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 text-[#647F73]" size={16} />
                    <input
                      type={showPass ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="input-editorial pl-10 pr-10"
                      required
                    />
                    <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-2.5 text-[#647F73] hover:text-[#16382B] p-0.5">
                      {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <button type="submit" disabled={isLoading} className="btn-pink w-full py-3.5 text-sm flex justify-center items-center gap-2 mt-2">
                  {isLoading ? <Loader2 className="animate-spin" size={18} /> : <><span>Teacher Login</span><ArrowRight size={15} /></>}
                </button>
              </form>
            )}

            {/* Student Form */}
            {loginType === 'student' && (
              <form onSubmit={handleStudentLogin} className="space-y-4">
                <div>
                  <label className="text-[11px] font-bold text-[#16382B] uppercase tracking-wider block mb-1.5">
                    Student Unique ID
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 text-[#647F73]" size={16} />
                    <input type="text" placeholder="e.g. 99999" value={uniqueId} onChange={(e) => setUniqueId(e.target.value)} className="input-editorial pl-10 font-mono" required />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#16382B] uppercase tracking-wider block mb-1.5">
                    জন্মতারিখ (DOB)
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3.5 top-3 text-[#647F73]" size={16} />
                    <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="input-editorial pl-10" required />
                  </div>
                </div>
                <button type="submit" disabled={isLoading} className="btn-pink w-full py-3.5 text-sm flex justify-center items-center gap-2 mt-2">
                  {isLoading ? <Loader2 className="animate-spin" size={18} /> : <><span>Student Portal Login</span><ArrowRight size={15} /></>}
                </button>
              </form>
            )}

            <div className="mt-7 pt-5 border-t border-[#16382B]/10 text-center flex items-center justify-center gap-1.5 text-[11px] text-[#647F73] font-semibold">
              <ShieldCheck size={14} className="text-[#16382B]" />
              Protected Role-Based School Session
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
