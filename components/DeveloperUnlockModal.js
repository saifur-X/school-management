'use client';

import { useState, useEffect } from 'react';
import {
  X, ShieldCheck, KeyRound, Mail, Lock, Eye, EyeOff, Loader2,
  AlertCircle, CheckCircle2, Terminal, UserCog,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  loadDeveloperControls,
  saveDeveloperControls,
  hashPasskey,
  verifyPasskey,
  setDeveloperSession,
  logDeveloperAudit,
} from '../lib/developerControl';

export default function DeveloperUnlockModal({
  isOpen,
  onClose,
  onUnlocked,
  currentAdminEmail = '',
  initialConfig = null,
}) {
  const [mode, setMode] = useState('passkey'); // 'passkey' | 'email' | 'setup'
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [devConfig, setDevConfig] = useState(initialConfig);
  const [schemaReady, setSchemaReady] = useState(true);

  // Unlock states
  const [passkey, setPasskey] = useState('');
  const [email, setEmail] = useState(currentAdminEmail || '');
  const [password, setPassword] = useState('');
  const [showSecret, setShowSecret] = useState(false);

  // First-time claim / setup states
  const [setupPasskey, setSetupPasskey] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [setupOwnerEmail, setSetupOwnerEmail] = useState(currentAdminEmail || '');
  const [setupSupportName, setSetupSupportName] = useState('');
  const [setupSupportPhone, setSetupSupportPhone] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setPasskey('');
    setPassword('');
    setShowSecret(false);
    setSetupPasskey('');
    setSetupConfirm('');

    let alive = true;
    const init = async () => {
      setLoadingConfig(true);
      const res = await loadDeveloperControls();
      if (!alive) return;
      setDevConfig(res.config);
      setSchemaReady(res.schemaReady);
      setEmail(res.config.dev_owner_email || currentAdminEmail || '');
      setSetupOwnerEmail(res.config.dev_owner_email || currentAdminEmail || '');
      setSetupSupportName(res.config.dev_support_name || 'System Developer');
      setSetupSupportPhone(res.config.dev_support_phone || '');
      const hasPasskey = Boolean(res.config.dev_passkey_hash);
      const hasOwnerEmail = Boolean(res.config.dev_owner_email);
      if (!hasPasskey && !hasOwnerEmail) {
        setMode('setup');
      } else if (hasPasskey) {
        setMode('passkey');
      } else {
        setMode('email');
      }
      setLoadingConfig(false);
    };
    init();

    return () => {
      alive = false;
    };
  }, [isOpen, currentAdminEmail]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const isClaimed = Boolean(devConfig?.dev_passkey_hash || devConfig?.dev_owner_email);

  const handleSetupSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    const cleanKey = setupPasskey.trim();
    if (cleanKey.length < 6) {
      setErrorMsg('Master Passkey kom-se-kom 6 characters-er hote hobe.');
      return;
    }
    if (cleanKey !== setupConfirm.trim()) {
      setErrorMsg('Passkey duito match korche na.');
      return;
    }

    setSubmitting(true);
    try {
      const passkeyHash = await hashPasskey(cleanKey);
      const nextCfg = {
        ...devConfig,
        dev_passkey_hash: passkeyHash,
        dev_owner_email: setupOwnerEmail.trim(),
        dev_support_name: setupSupportName.trim() || 'System Developer',
        dev_support_phone: setupSupportPhone.trim(),
      };
      const saved = await saveDeveloperControls(nextCfg);
      const devSess = setDeveloperSession({
        actor: setupSupportName.trim() || 'Developer',
        email: setupOwnerEmail.trim(),
      });
      await logDeveloperAudit(
        'DEV_CLAIMED',
        `Developer ownership initialized${setupOwnerEmail.trim() ? ` (${setupOwnerEmail.trim()})` : ''}`,
        setupSupportName.trim() || 'Developer'
      );
      if (onUnlocked) {
        onUnlocked({ config: saved.config, session: devSess, schemaReady: saved.schemaReady });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Setup failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasskeyUnlock = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const ok = await verifyPasskey(passkey.trim(), devConfig?.dev_passkey_hash);
      if (!ok) {
        setErrorMsg('Invalid Developer Master Passkey.');
        setSubmitting(false);
        return;
      }
      const devSess = setDeveloperSession({
        actor: devConfig?.dev_support_name || 'Developer',
        email: devConfig?.dev_owner_email || '',
      });
      await logDeveloperAudit(
        'DEV_UNLOCK',
        'Developer Console unlocked via Master Passkey',
        devConfig?.dev_support_name || 'Developer'
      );
      if (onUnlocked) {
        onUnlocked({ config: devConfig, session: devSess, schemaReady });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not verify passkey.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailUnlock = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    const cleanEmail = email.trim().toLowerCase();
    const ownerEmail = String(devConfig?.dev_owner_email || '').trim().toLowerCase();
    if (ownerEmail && cleanEmail !== ownerEmail) {
      setErrorMsg('Ei email ta registered Developer owner account noi.');
      return;
    }
    if (!isSupabaseConfigured) {
      setErrorMsg('Supabase environment variables missing — Master Passkey use koro.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password: password.trim(),
      });
      if (error || !data?.session) {
        setErrorMsg('Developer email ba password bhul.');
        setSubmitting(false);
        return;
      }
      const devSess = setDeveloperSession({
        actor: devConfig?.dev_support_name || 'Developer',
        email: data.session.user?.email || email.trim(),
      });
      await logDeveloperAudit(
        'DEV_UNLOCK',
        `Developer Console unlocked via Owner Auth (${email.trim()})`,
        devConfig?.dev_support_name || 'Developer'
      );
      if (onUnlocked) {
        onUnlocked({ config: devConfig, session: devSess, schemaReady, supabaseSession: data.session });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => { if (!submitting) onClose(); }}
    >
      <div
        className="w-full max-w-md rounded-2xl overflow-hidden bg-surface border border-line-subtle shadow-elevated animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Executive Deep Pine Header */}
        <div className="bg-[#0E1F1C] text-white px-6 py-5 flex items-start justify-between gap-3 border-b border-teal-500/25">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
              <Terminal size={19} />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-white">
                {mode === 'setup' ? 'Setup Developer Ownership' : 'Developer Console'}
              </h2>
              <p className="text-[11px] text-slate-300/80 mt-0.5">
                {mode === 'setup'
                  ? 'First-time owner claim — school registration & tech lock'
                  : 'Authorized vendor access only'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close developer dialog"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6">
          {loadingConfig ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-ink-muted">
              <Loader2 size={20} className="animate-spin text-accent" />
              <span>Checking ownership status...</span>
            </div>
          ) : (
            <>
              {!schemaReady && (
                <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] text-amber-900 flex items-start gap-2">
                  <AlertCircle size={14} className="text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Database table <code className="font-mono font-semibold">developer_controls</code> ekhono create hoyni. Local preview mode-e kaaj korbe — Console-er moddhe theke SQL migration copy kore run korlei cloud-e sync hobe.
                  </span>
                </div>
              )}

              {isClaimed && mode !== 'setup' && (
                <div className="grid grid-cols-2 bg-surface-muted p-1 rounded-xl mb-5 border border-line-subtle">
                  <button
                    type="button"
                    disabled={!devConfig?.dev_passkey_hash}
                    onClick={() => { setMode('passkey'); setErrorMsg(''); }}
                    className={`py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 disabled:opacity-40 ${
                      mode === 'passkey' ? 'bg-surface text-ink shadow-sm border border-line-subtle' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <KeyRound size={13} /> Master Passkey
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMode('email'); setErrorMsg(''); }}
                    className={`py-2 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                      mode === 'email' ? 'bg-surface text-ink shadow-sm border border-line-subtle' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Mail size={13} /> Owner Email
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700 flex items-center gap-2"
                >
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {mode === 'setup' && (
                <form onSubmit={handleSetupSubmit} className="space-y-3.5">
                  <div className="rounded-xl bg-accent-soft border border-accent/20 px-3.5 py-2.5 text-[11.5px] text-ink-secondary flex items-start gap-2">
                    <ShieldCheck size={15} className="text-accent shrink-0 mt-0.5" />
                    <span>
                      Passkey set korle <strong>School Admin</strong> ar profile/registration/UPI/reset change korte parbe na — shudhu tumi parbe.
                    </span>
                  </div>

                  <div>
                    <label htmlFor="dev-setup-name" className="text-xs font-semibold text-ink-secondary block mb-1">
                      Your Name / Brand (Support Contact)
                    </label>
                    <div className="relative">
                      <UserCog size={14} className="absolute left-3.5 top-3 text-ink-muted" />
                      <input
                        id="dev-setup-name"
                        type="text"
                        placeholder="e.g. Saifur Rahman · Tech Support"
                        value={setupSupportName}
                        onChange={(e) => setSetupSupportName(e.target.value)}
                        className="input-editorial pl-10"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="dev-setup-phone" className="text-xs font-semibold text-ink-secondary block mb-1">
                        Support Phone / WhatsApp
                      </label>
                      <input
                        id="dev-setup-phone"
                        type="tel"
                        placeholder="e.g. 9876543210"
                        value={setupSupportPhone}
                        onChange={(e) => setSetupSupportPhone(e.target.value)}
                        className="input-editorial font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="dev-setup-email" className="text-xs font-semibold text-ink-secondary block mb-1">
                        Owner Email (Optional)
                      </label>
                      <input
                        id="dev-setup-email"
                        type="email"
                        placeholder="owner@domain.com"
                        value={setupOwnerEmail}
                        onChange={(e) => setSetupOwnerEmail(e.target.value)}
                        className="input-editorial"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="dev-setup-key" className="text-xs font-semibold text-ink-secondary block mb-1">
                      Create Master Passkey (min 6 chars) *
                    </label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3.5 top-3 text-ink-muted" />
                      <input
                        id="dev-setup-key"
                        type={showSecret ? 'text' : 'password'}
                        placeholder="Strong secret passkey"
                        value={setupPasskey}
                        onChange={(e) => setSetupPasskey(e.target.value)}
                        className="input-editorial pl-10 pr-10 font-mono"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecret(!showSecret)}
                        aria-label="Toggle secret visibility"
                        className="absolute right-3 top-2.5 text-ink-muted hover:text-ink p-0.5"
                      >
                        {showSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="dev-setup-confirm" className="text-xs font-semibold text-ink-secondary block mb-1">
                      Confirm Master Passkey *
                    </label>
                    <input
                      id="dev-setup-confirm"
                      type={showSecret ? 'text' : 'password'}
                      placeholder="Re-enter passkey"
                      value={setupConfirm}
                      onChange={(e) => setSetupConfirm(e.target.value)}
                      className="input-editorial font-mono"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary w-full py-3 text-xs flex items-center justify-center gap-2 mt-2"
                  >
                    {submitting ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                    <span>{submitting ? 'Activating...' : 'Claim Developer Ownership & Unlock'}</span>
                  </button>
                </form>
              )}

              {mode === 'passkey' && (
                <form onSubmit={handlePasskeyUnlock} className="space-y-4">
                  <div>
                    <label htmlFor="dev-unlock-key" className="text-xs font-semibold text-ink-secondary block mb-1.5">
                      Developer Master Passkey
                    </label>
                    <div className="relative">
                      <KeyRound size={15} className="absolute left-3.5 top-3 text-ink-muted" />
                      <input
                        id="dev-unlock-key"
                        type={showSecret ? 'text' : 'password'}
                        placeholder="Enter Master Passkey"
                        value={passkey}
                        onChange={(e) => setPasskey(e.target.value)}
                        className="input-editorial pl-10 pr-10 font-mono"
                        autoFocus
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecret(!showSecret)}
                        aria-label="Toggle passkey visibility"
                        className="absolute right-3 top-2.5 text-ink-muted hover:text-ink p-0.5"
                      >
                        {showSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary w-full py-3 text-xs flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
                    <span>{submitting ? 'Verifying...' : 'Unlock Developer Console'}</span>
                  </button>
                </form>
              )}

              {mode === 'email' && (
                <form onSubmit={handleEmailUnlock} className="space-y-3.5">
                  <div>
                    <label htmlFor="dev-email" className="text-xs font-semibold text-ink-secondary block mb-1">
                      Registered Developer Email
                    </label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3.5 top-3 text-ink-muted" />
                      <input
                        id="dev-email"
                        type="email"
                        placeholder="owner@domain.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="input-editorial pl-10"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="dev-password" className="text-xs font-semibold text-ink-secondary block mb-1">
                      Supabase Auth Password
                    </label>
                    <div className="relative">
                      <Lock size={14} className="absolute left-3.5 top-3 text-ink-muted" />
                      <input
                        id="dev-password"
                        type={showSecret ? 'text' : 'password'}
                        placeholder="Enter password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="input-editorial pl-10 pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecret(!showSecret)}
                        aria-label="Toggle password visibility"
                        className="absolute right-3 top-2.5 text-ink-muted hover:text-ink p-0.5"
                      >
                        {showSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary w-full py-3 text-xs flex items-center justify-center gap-2"
                  >
                    {submitting ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
                    <span>{submitting ? 'Authenticating...' : 'Sign In & Unlock'}</span>
                  </button>
                </form>
              )}

              <p className="mt-5 pt-3.5 border-t border-line-subtle text-[11px] text-ink-muted text-center">
                Developer Mode auto-locks when this browser tab closes. All school data remains protected.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
