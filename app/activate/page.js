'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  School, KeyRound, CheckCircle2, AlertCircle, Loader2,
  ArrowRight, ShieldCheck, Calendar, Layers, PhoneCall,
  Mail, Lock, Eye, EyeOff, MapPin,
} from 'lucide-react';
import ThemeToggle from '../../components/ThemeToggle';
import { normalizeImageUrl, handleImgError } from '../../lib/imageUrl';
import {
  lookupLicenseByKey,
  activateSchoolLicense,
  provisionSchoolAdminAuth,
  loadDeveloperControls,
  DEVELOPER_MODULE_CATALOG,
} from '../../lib/developerControl';

function ActivatePortalInner() {
  const searchParams = useSearchParams();
  const [step, setStep] = useState(1); // 1 = verify key, 2 = confirm details & create admin login, 3 = done
  const [licenseKey, setLicenseKey] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [activating, setActivating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifiedLicense, setVerifiedLicense] = useState(null);
  const [activatedResult, setActivatedResult] = useState(null);
  const [authOutcome, setAuthOutcome] = useState(null);

  const [principalName, setPrincipalName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  // School Admin login setup right during activation
  const [setupAdminNow, setSetupAdminNow] = useState(true);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [brand, setBrand] = useState({
    name: 'i MS School ERP',
    logo: '',
    supportName: 'Software Provider',
    supportPhone: '',
    supportEmail: '',
  });

  useEffect(() => {
    const keyFromUrl = searchParams?.get('key');
    if (keyFromUrl) {
      setLicenseKey(keyFromUrl.trim().toUpperCase());
    }
    loadDeveloperControls()
      .then((res) => {
        if (res?.config) {
          setBrand({
            name: res.config.software_name || 'i MS School ERP',
            logo: res.config.software_logo_url || '',
            supportName: res.config.dev_support_name || 'Software Provider',
            supportPhone: res.config.dev_support_phone || '',
            supportEmail: res.config.dev_support_email || '',
          });
        }
      })
      .catch(() => {});
  }, [searchParams]);

  const handleVerifyKey = async (e) => {
    e.preventDefault();
    if (verifying) return;
    setErrorMsg('');
    setVerifying(true);
    try {
      const res = await lookupLicenseByKey(licenseKey);
      if (!res.found || !res.license) {
        setErrorMsg(res.error || 'Invalid License Key. Please verify and try again.');
        setVerifying(false);
        return;
      }
      const lic = res.license;
      if (String(lic.status || '').toLowerCase() === 'suspended') {
        setErrorMsg('This license key is suspended. Please contact your software provider.');
        setVerifying(false);
        return;
      }
      setVerifiedLicense(lic);
      setPrincipalName(lic.principal_name || lic.contact_name || '');
      setContactPhone(lic.contact_phone || '');
      setContactEmail(lic.contact_email || '');
      setAdminEmail(lic.admin_email || lic.contact_email || '');
      setStep(2);
    } catch (err) {
      setErrorMsg(err?.message || 'Verification failed. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleActivate = async (e) => {
    e.preventDefault();
    if (activating || !verifiedLicense) return;
    setErrorMsg('');

    if (setupAdminNow) {
      if (!adminEmail.trim() || !adminEmail.includes('@')) {
        setErrorMsg('Please enter a valid School Admin Email address.');
        return;
      }
      if (adminPassword.trim().length < 6) {
        setErrorMsg('Admin Password must be at least 6 characters.');
        return;
      }
      if (adminPassword.trim() !== adminConfirm.trim()) {
        setErrorMsg('Admin passwords do not match.');
        return;
      }
    }

    setActivating(true);
    try {
      const activated = await activateSchoolLicense({
        license: verifiedLicense,
        principalName,
        phone: contactPhone,
        email: contactEmail,
        adminEmail: setupAdminNow ? adminEmail.trim().toLowerCase() : (verifiedLicense.admin_email || ''),
      });

      let provRes = null;
      if (setupAdminNow) {
        provRes = await provisionSchoolAdminAuth(
          adminEmail.trim().toLowerCase(),
          adminPassword.trim(),
          {
            supabaseUrl: verifiedLicense.supabase_url,
            supabaseAnonKey: verifiedLicense.supabase_anon_key,
            clientCode: verifiedLicense.client_code,
          }
        );
      }
      setAuthOutcome(provRes);
      setActivatedResult(activated);
      setStep(3);
    } catch (err) {
      setErrorMsg(err?.message || 'Activation failed. Please try again.');
    } finally {
      setActivating(false);
    }
  };

  const enabledModulesList = verifiedLicense?.enabled_modules
    ? DEVELOPER_MODULE_CATALOG.filter((m) =>
        m.key === 'profile_edit'
          ? verifiedLicense.enabled_modules[m.key] === true
          : verifiedLicense.enabled_modules[m.key] !== false
      )
    : [];

  return (
    <div className="min-h-[100dvh] auth-canvas flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-ink">
      <div className="w-full max-w-2xl flex items-center justify-between mb-4">
        <Link href="/login" className="inline-flex items-center gap-2 text-xs font-bold text-ink hover:opacity-80 transition">
          {brand.logo ? (
            <img
              src={normalizeImageUrl(brand.logo, 160)}
              referrerPolicy="no-referrer"
              onError={handleImgError(brand.logo, false)}
              alt={brand.name}
              className="w-7 h-7 rounded-lg bg-white p-0.5 object-contain border border-line-subtle"
            />
          ) : (
            <span className="w-7 h-7 rounded-lg bg-[#0E1F1C] text-white flex items-center justify-center">
              <School size={14} className="text-teal-300" />
            </span>
          )}
          <span className="tracking-tight">{brand.name}</span>
        </Link>
        <ThemeToggle compact />
      </div>

      <div className="w-full max-w-2xl editorial-panel rounded-2xl overflow-hidden shadow-elevated animate-fade-in">
        {/* Deep Pine Header */}
        <div className="bg-[#0E1F1C] text-white px-6 sm:px-8 py-6 border-b border-teal-500/25">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-200 text-[10px] font-bold uppercase tracking-wider mb-2">
                <ShieldCheck size={12} /> Official License Onboarding
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                {step === 1 && 'Activate Your School ERP'}
                {step === 2 && 'Confirm School & Create Login'}
                {step === 3 && 'Software Activated Successfully'}
              </h1>
              <p className="text-xs text-slate-300/80 mt-1">
                {step === 1 && `Enter the License Key issued by ${brand.supportName}.`}
                {step === 2 && 'Verify your registered school details and set your private School Admin password.'}
                {step === 3 && 'Your school portal is now active and ready to sign in.'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`w-7 h-7 rounded-full text-[11px] font-bold flex items-center justify-center border ${
                    step >= n
                      ? 'bg-teal-500 border-teal-400 text-white'
                      : 'bg-white/5 border-white/15 text-slate-400'
                  }`}
                >
                  {step > n ? <CheckCircle2 size={13} /> : n}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 bg-surface">
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 text-xs font-medium flex items-start gap-2"
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleVerifyKey} className="space-y-4">
              <div>
                <label htmlFor="license-key-input" className="text-xs font-semibold text-ink-secondary block mb-1.5">
                  License / Activation Key *
                </label>
                <div className="relative">
                  <KeyRound size={16} className="absolute left-3.5 top-3.5 text-ink-muted" />
                  <input
                    id="license-key-input"
                    type="text"
                    value={licenseKey}
                    onChange={(e) => {
                      setLicenseKey(e.target.value.toUpperCase());
                      setErrorMsg('');
                    }}
                    placeholder="IMS-PRO-XXXX-XXXX-XXXX"
                    className="input-editorial pl-10 py-3 font-mono font-bold tracking-wider uppercase text-sm"
                    required
                  />
                </div>
                <p className="text-[11px] text-ink-muted mt-1.5">
                  Your key was sent via WhatsApp or email after purchasing the software license.
                </p>
              </div>

              <button
                type="submit"
                disabled={verifying || !licenseKey.trim()}
                className="btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {verifying ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Verifying Key...</span>
                  </>
                ) : (
                  <>
                    <span>Verify License Key</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>

              <div className="pt-4 mt-4 border-t border-line-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <Link href="/login" className="font-semibold text-accent hover:underline">
                  &larr; Back to Software Login
                </Link>
                {brand.supportPhone && (
                  <a href={`tel:${brand.supportPhone}`} className="inline-flex items-center gap-1 font-medium text-ink-secondary hover:text-accent">
                    <PhoneCall size={12} /> Need a key? {brand.supportPhone}
                  </a>
                )}
              </div>
            </form>
          )}

          {step === 2 && verifiedLicense && (
            <form onSubmit={handleActivate} className="space-y-5">
              {/* Verified School Card (shows school logo, name, address, board) */}
              <div className="rounded-xl bg-accent-soft border border-accent/25 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {verifiedLicense.logo_url ? (
                      <img
                        src={normalizeImageUrl(verifiedLicense.logo_url, 240)}
                        referrerPolicy="no-referrer"
                        onError={handleImgError(verifiedLicense.logo_url, false)}
                        alt={verifiedLicense.school_name}
                        className="w-12 h-12 rounded-xl bg-white p-1 object-contain border border-line-subtle shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[#0E1F1C] text-teal-300 flex items-center justify-center shrink-0">
                        <School size={22} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-accent-text">Verified School Registration</p>
                      <h2 className="text-lg font-bold text-ink truncate">{verifiedLicense.school_name}</h2>
                      {(verifiedLicense.address || verifiedLicense.city) && (
                        <p className="text-[11px] text-ink-secondary flex items-center gap-1 truncate">
                          <MapPin size={11} className="text-accent shrink-0" />
                          <span>{verifiedLicense.address || verifiedLicense.city}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#0E1F1C] text-teal-300 text-xs font-bold shrink-0">
                    {verifiedLicense.plan} Plan
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-accent/15 text-xs">
                  <div>
                    <span className="text-ink-muted block text-[10px]">Client Code</span>
                    <span className="font-mono font-bold text-ink">{verifiedLicense.client_code}</span>
                  </div>
                  <div>
                    <span className="text-ink-muted block text-[10px]">Valid Until</span>
                    <span className="font-semibold text-ink inline-flex items-center gap-1">
                      <Calendar size={12} className="text-accent" />
                      {verifiedLicense.expiry_date || 'Perpetual'}
                    </span>
                  </div>
                  <div>
                    <span className="text-ink-muted block text-[10px]">Modules Included</span>
                    <span className="font-semibold text-ink inline-flex items-center gap-1">
                      <Layers size={12} className="text-accent" />
                      {enabledModulesList.length} / {DEVELOPER_MODULE_CATALOG.length}
                    </span>
                  </div>
                </div>
                {enabledModulesList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {enabledModulesList.map((m) => (
                      <span key={m.key} className="px-2 py-0.5 rounded-md bg-surface text-ink-secondary border border-line-subtle text-[10.5px] font-medium">
                        {m.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Create School Admin Login Right Here! */}
              <div className="rounded-xl bg-surface-muted border border-line-subtle p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-ink">School Admin Login Credentials</h3>
                    <p className="text-[11px] text-ink-muted">Set the email &amp; password your school will use on /login.</p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!setupAdminNow}
                      onChange={(e) => setSetupAdminNow(!e.target.checked)}
                      className="accent-[#0D6E5E] rounded"
                    />
                    I already have a login
                  </label>
                </div>

                {setupAdminNow && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="act-admin-email" className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        School Admin Login Email *
                      </label>
                      <div className="relative">
                        <Mail size={14} className="absolute left-3.5 top-3 text-ink-muted" />
                        <input
                          id="act-admin-email"
                          type="email"
                          value={adminEmail}
                          onChange={(e) => setAdminEmail(e.target.value)}
                          placeholder="principal@yourschool.edu"
                          className="input-editorial pl-10"
                          required={setupAdminNow}
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="act-admin-pass" className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Create Admin Password *
                      </label>
                      <div className="relative">
                        <Lock size={14} className="absolute left-3.5 top-3 text-ink-muted" />
                        <input
                          id="act-admin-pass"
                          type={showPass ? 'text' : 'password'}
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          placeholder="Min 6 characters"
                          className="input-editorial pl-10 pr-9"
                          required={setupAdminNow}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass(!showPass)}
                          aria-label="Toggle password"
                          className="absolute right-2.5 top-2.5 text-ink-muted hover:text-ink"
                        >
                          {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="act-admin-confirm" className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Confirm Password *
                      </label>
                      <input
                        id="act-admin-confirm"
                        type={showPass ? 'text' : 'password'}
                        value={adminConfirm}
                        onChange={(e) => setAdminConfirm(e.target.value)}
                        placeholder="Re-enter password"
                        className="input-editorial"
                        required={setupAdminNow}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-ink-secondary block mb-1">Principal / Contact Name</label>
                  <input type="text" value={principalName} onChange={(e) => setPrincipalName(e.target.value)} className="input-editorial" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-ink-secondary block mb-1">School Contact Phone</label>
                  <input type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="input-editorial font-mono" />
                </div>
              </div>

              <p className="text-[11px] text-ink-muted">
                Activation merges your registered school profile safely without deleting any existing students, fees, marks, or attendance records.
              </p>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={activating}
                  onClick={() => { setStep(1); setErrorMsg(''); }}
                  className="btn-outline-forest px-5 py-3 text-xs"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={activating}
                  className="btn-primary flex-1 py-3 text-sm flex items-center justify-center gap-2"
                >
                  {activating ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Activating Portal...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      <span>{setupAdminNow ? 'Activate & Create Admin Login' : 'Activate Software Now'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {step === 3 && activatedResult && (
            <div className="text-center space-y-5 py-2">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 size={32} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-ink">{activatedResult.school_name} is Active!</h2>
                <p className="text-xs text-ink-secondary mt-1.5 max-w-md mx-auto">
                  License <span className="font-mono font-semibold text-ink">{activatedResult.client_code}</span> ({activatedResult.plan}) is live. Your school logo &amp; name will appear inside the dashboard after sign in.
                </p>
              </div>

              {authOutcome && (
                <div className={`rounded-xl border p-3.5 text-xs text-left max-w-md mx-auto ${
                  authOutcome.status === 'ready'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : authOutcome.status === 'confirm_needed' || authOutcome.status === 'exists' || authOutcome.status === 'offline'
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}>
                  <p className="font-bold">
                    {authOutcome.status === 'ready' && 'Admin Login Created!'}
                    {authOutcome.status === 'confirm_needed' && 'Verify Email to Finish'}
                    {authOutcome.status === 'exists' && 'Admin Account Already Exists'}
                    {authOutcome.status === 'offline' && 'Preview Mode Notice'}
                    {authOutcome.status === 'error' && 'Admin Account Warning'}
                  </p>
                  <p className="mt-1 opacity-90">{authOutcome.message}</p>
                </div>
              )}

              <div className="rounded-xl bg-surface-muted border border-line-subtle p-4 text-left text-xs space-y-1.5 max-w-md mx-auto">
                <p className="font-bold text-ink">Ready to Sign In:</p>
                <p className="text-ink-secondary">
                  School Code: <strong className="font-mono text-accent">{activatedResult.client_code}</strong>
                </p>
                {(adminEmail || activatedResult.admin_email) && (
                  <p className="text-ink-secondary">
                    Admin Email: <strong className="font-mono text-ink">{adminEmail || activatedResult.admin_email}</strong>
                  </p>
                )}
                <p className="text-ink-secondary">
                  Your portal is automatically connected to your school&apos;s private database. Choose the <strong>Admin</strong> tab on login.
                </p>
              </div>

              <Link
                href={`/login?school=${encodeURIComponent(activatedResult.client_code || '')}`}
                className="btn-primary inline-flex items-center justify-center gap-2 px-8 py-3.5 text-sm"
              >
                <span>Go to Login</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ActivatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen auth-canvas flex items-center justify-center text-xs text-ink-muted">
          <Loader2 className="animate-spin mr-2 text-accent" size={18} /> Loading activation portal...
        </div>
      }
    >
      <ActivatePortalInner />
    </Suspense>
  );
}
