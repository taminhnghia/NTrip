/**
 * NTrip V7.3.1 — Real Supabase Authentication & Account Pages
 * Routes: /login, /register, /forgot-password, /reset-password, /auth/callback,
 *         /account/settings, /account/security + AdminRouteGuard
 * - Pure 4-language copy via t('v73.*')
 * - Zero hardcoded demo credentials or auto-login
 * - Access token kept strictly in JS memory via supabaseAuthClient
 */

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { APP_CONFIG } from '@/config/appConfig';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV6Store } from '@/stores/useNTripV6Store';
import {
  buildAuthCallbackUrl,
  consumeAuthCallbackFromHash,
  fetchCurrentSessionUser,
  getGoogleOAuthAuthorizeUrl,
  getInMemoryAccessToken,
  isGoogleOAuthConfigured,
  isRealAuthConfigured,
  isSafeInternalRedirect,
  requestAccountDataExport,
  requestAccountDeletion,
  requestPasswordRecovery,
  resendVerificationEmail,
  restoreSessionOnce,
  signInWithEmail,
  signOutSession,
  signUpWithEmail,
  syncPendingCallbackSession,
  updatePassword,
} from '@/services/supabaseAuthClient';
import { getRoleLabelKey } from '@/utils/roleLabel';
import type { UserRole } from '@/types';

export function mapServerRoleToUiRole(serverRole?: string): UserRole {
  switch (serverRole) {
    case 'super_admin':
      return 'super_admin';
    case 'admin':
    case 'finance':
      return 'admin';
    case 'moderator':
      return 'moderator';
    case 'support':
      return 'support';
    case 'partner_owner':
    case 'partner_staff':
    case 'partner':
      return 'partner_applicant';
    case 'creator':
      return 'creator';
    case 'affiliate':
      return 'affiliate';
    default:
      return 'traveller';
  }
}

function AuthDisabledNotice() {
  const { t } = useI18n();
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
      <div className="space-y-1">
        <div className="font-bold">{t('v73.authDisabledTitle')}</div>
        <p className="leading-relaxed">{t('v73.authDisabledDesc')}</p>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { locale, t, lp } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setAuthenticatedUser = useNTripStore((s) => s.setAuthenticatedUser);
  const showToast = useNTripStore((s) => s.showToast);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const authReady = isRealAuthConfigured();
  const googleReady = isGoogleOAuthConfigured();
  const rawNext = searchParams.get('next');
  const nextPath = isSafeInternalRedirect(rawNext) ? rawNext! : lp('/account');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.includes('@')) {
      setErrorMsg(t('v73.errEmailInvalid'));
      return;
    }
    if (!password) {
      setErrorMsg(t('v73.errInvalidCreds'));
      return;
    }
    setSubmitting(true);
    const result = await signInWithEmail(email, password);
    setSubmitting(false);

    if (!result.ok || !result.data) {
      setErrorMsg(result.status === 'DISABLED' ? t('v73.authDisabledDesc') : t('v73.errInvalidCreds'));
      return;
    }

    // Verify role from server when available, never trusting client metadata
    const effective = result.data;
    setAuthenticatedUser({
      id: effective.id,
      name: effective.fullName || effective.email.split('@')[0] || '',
      email: effective.email,
      role: mapServerRoleToUiRole(effective.role),
      rewardsPoints: 0,
    });
    showToast(t('v73.loginTitle'));
    navigate(nextPath, { replace: true });
  };

  const handleGoogleLogin = () => {
    const res = getGoogleOAuthAuthorizeUrl(buildAuthCallbackUrl(locale));
    if (res.ok && res.data?.url) {
      window.location.assign(res.data.url);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#10233F]">{t('v73.loginTitle')}</h1>
          <p className="text-xs text-[#64748B]">{t('v73.loginSubtitle')}</p>
        </div>

        {!authReady && <AuthDisabledNotice />}

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="ntrip-login-email" className="text-xs font-semibold text-[#172B4D]">
              {t('v73.emailLabel')}
            </label>
            <input
              id="ntrip-login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('v73.emailPlaceholder')}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] px-3.5 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="ntrip-login-password" className="text-xs font-semibold text-[#172B4D]">
                {t('v73.passwordLabel')}
              </label>
              <Link to={lp('/forgot-password')} className="text-xs font-semibold text-[#0066FF] hover:underline">
                {t('v73.forgotLink')}
              </Link>
            </div>
            <div className="relative">
              <input
                id="ntrip-login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('v73.passwordPlaceholder')}
                className="w-full h-11 rounded-xl border border-[#CBD5E1] pl-3.5 pr-11 text-sm focus:border-[#0066FF] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? t('v73.hidePassword') : t('v73.showPassword')}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="rounded border-[#CBD5E1]"
            />
            <span>{t('v73.rememberSession')}</span>
          </label>

          <button
            type="submit"
            disabled={submitting || !authReady}
            className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {t('v73.signIn')}
          </button>
        </form>

        {googleReady && (
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full h-11 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-sm font-semibold text-[#172B4D] transition-colors"
          >
            {t('v73.googleLoginCta')}
          </button>
        )}

        <p className="text-center text-xs text-[#64748B]">
          {t('v73.noAccountPrompt')}{' '}
          <Link to={lp('/register')} className="font-semibold text-[#0066FF] hover:underline">
            {t('v73.signUp')}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { locale, t, lp } = useI18n();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const authReady = isRealAuthConfigured();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (fullName.trim().length < 2) {
      setErrorMsg(t('v73.errNameRequired'));
      return;
    }
    if (!email.includes('@')) {
      setErrorMsg(t('v73.errEmailInvalid'));
      return;
    }
    if (password.length < 8) {
      setErrorMsg(t('v73.errPasswordLength'));
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(t('v73.errPasswordMismatch'));
      return;
    }
    if (!acceptTerms || !acceptPrivacy) {
      setErrorMsg(t('v73.errTermsRequired'));
      return;
    }

    setSubmitting(true);
    const result = await signUpWithEmail(email, password, {
      fullName: fullName.trim(),
      phone: phone.trim(),
      redirectTo: buildAuthCallbackUrl(locale),
    });
    setSubmitting(false);

    if (!result.ok) {
      if (result.errorCode === 'USER_ALREADY_EXISTS') {
        setErrorMsg(t('v73.errDuplicateEmail'));
      } else if (result.status === 'DISABLED') {
        setErrorMsg(t('v73.authDisabledDesc'));
      } else {
        setErrorMsg(result.message);
      }
      return;
    }
    setSuccessMsg(t('v73.msgRegisterOk'));
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#10233F]">{t('v73.registerTitle')}</h1>
          <p className="text-xs text-[#64748B]">{t('v73.registerSubtitle')}</p>
        </div>

        {!authReady && <AuthDisabledNotice />}

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="ntrip-reg-name" className="text-xs font-semibold text-[#172B4D]">
              {t('v73.fullNameLabel')}
            </label>
            <input
              id="ntrip-reg-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t('v73.fullNamePlaceholder')}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] px-3.5 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="ntrip-reg-email" className="text-xs font-semibold text-[#172B4D]">
              {t('v73.emailLabel')}
            </label>
            <input
              id="ntrip-reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('v73.emailPlaceholder')}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] px-3.5 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="ntrip-reg-phone" className="text-xs font-semibold text-[#172B4D]">
              {t('v73.phoneLabel')}
            </label>
            <input
              id="ntrip-reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t('v73.phonePlaceholder')}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] px-3.5 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="ntrip-reg-password" className="text-xs font-semibold text-[#172B4D]">
              {t('v73.passwordLabel')}
            </label>
            <div className="relative">
              <input
                id="ntrip-reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('v73.passwordPlaceholder')}
                className="w-full h-11 rounded-xl border border-[#CBD5E1] pl-3.5 pr-11 text-sm focus:border-[#0066FF] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? t('v73.hidePassword') : t('v73.showPassword')}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#172B4D]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="ntrip-reg-confirm" className="text-xs font-semibold text-[#172B4D]">
              {t('v73.confirmPasswordLabel')}
            </label>
            <input
              id="ntrip-reg-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('v73.passwordPlaceholder')}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] px-3.5 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>

          <div className="space-y-2 pt-1 text-xs text-[#475569]">
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-0.5" />
              <span>
                {t('v73.acceptTerms')}{' '}
                <Link to={lp('/terms')} className="text-[#0066FF] hover:underline">({t('v21.termsLabel')})</Link>
              </span>
            </label>
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={acceptPrivacy} onChange={(e) => setAcceptPrivacy(e.target.checked)} className="mt-0.5" />
              <span>
                {t('v73.acceptPrivacy')}{' '}
                <Link to={lp('/privacy')} className="text-[#0066FF] hover:underline">({t('v21.privacyLabel')})</Link>
              </span>
            </label>
          </div>

          <p className="text-[11px] text-[#64748B] leading-relaxed">{t('v73.securityRoleNote')}</p>

          <button
            type="submit"
            disabled={submitting || !authReady}
            className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {t('v73.createAccountCta')}
          </button>
        </form>

        <p className="text-center text-xs text-[#64748B]">
          {t('v73.haveAccountPrompt')}{' '}
          <Link to={lp('/login')} className="font-semibold text-[#0066FF] hover:underline">
            {t('v73.signIn')}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { locale, t, lp } = useI18n();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const authReady = isRealAuthConfigured();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!email.includes('@')) {
      setMessage({ ok: false, text: t('v73.errEmailInvalid') });
      return;
    }
    setSubmitting(true);
    const origin = typeof window !== 'undefined' ? window.location.origin.replace(/\/+$/, '') : APP_CONFIG.siteUrl;
    const res = await requestPasswordRecovery(email, origin ? `${origin}/${locale}/reset-password` : undefined);
    setSubmitting(false);
    setMessage({
      ok: res.ok,
      text: res.ok ? t('v73.msgResetSent') : res.status === 'DISABLED' ? t('v73.authDisabledDesc') : res.message,
    });
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#10233F]">{t('v73.forgotTitle')}</h1>
          <p className="text-xs text-[#64748B]">{t('v73.forgotSubtitle')}</p>
        </div>

        {!authReady && <AuthDisabledNotice />}

        {message && (
          <div
            role={message.ok ? 'status' : 'alert'}
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              message.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="ntrip-forgot-email" className="text-xs font-semibold text-[#172B4D]">
              {t('v73.emailLabel')}
            </label>
            <input
              id="ntrip-forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('v73.emailPlaceholder')}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] px-3.5 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || !authReady}
            className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-50 text-white text-sm font-semibold"
          >
            {t('v73.sendResetLink')}
          </button>
        </form>

        <p className="text-center text-xs text-[#64748B]">
          <Link to={lp('/login')} className="font-semibold text-[#0066FF] hover:underline">
            {t('v73.signIn')}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { t, lp } = useI18n();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const authReady = isRealAuthConfigured();

  useEffect(() => {
    const parsed = consumeAuthCallbackFromHash();
    if (parsed.error) {
      setStatus({ ok: false, text: t('v73.msgCallbackError') });
    }
  }, [t]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (newPassword.length < 8) {
      setStatus({ ok: false, text: t('v73.errPasswordLength') });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus({ ok: false, text: t('v73.errPasswordMismatch') });
      return;
    }
    setSubmitting(true);
    const res = await updatePassword(newPassword);
    setSubmitting(false);
    if (!res.ok) {
      setStatus({ ok: false, text: res.status === 'DISABLED' ? t('v73.authDisabledDesc') : res.message });
      return;
    }
    setStatus({ ok: true, text: t('v73.msgPasswordUpdated') });
    window.setTimeout(() => navigate(lp('/account/security')), 1200);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#10233F]">{t('v73.resetTitle')}</h1>
          <p className="text-xs text-[#64748B]">{t('v73.resetSubtitle')}</p>
        </div>

        {!authReady && <AuthDisabledNotice />}

        {status && (
          <div
            role={status.ok ? 'status' : 'alert'}
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              status.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {status.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="ntrip-reset-new" className="text-xs font-semibold text-[#172B4D]">
              {t('v73.newPasswordLabel')}
            </label>
            <input
              id="ntrip-reset-new"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t('v73.passwordPlaceholder')}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] px-3.5 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ntrip-reset-confirm" className="text-xs font-semibold text-[#172B4D]">
              {t('v73.confirmPasswordLabel')}
            </label>
            <input
              id="ntrip-reset-confirm"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('v73.passwordPlaceholder')}
              className="w-full h-11 rounded-xl border border-[#CBD5E1] px-3.5 text-sm focus:border-[#0066FF] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || !authReady}
            className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-50 text-white text-sm font-semibold"
          >
            {t('v73.updatePasswordCta')}
          </button>
        </form>
      </div>
    </div>
  );
}

export function AuthCallbackPage() {
  const { t, lp } = useI18n();
  const navigate = useNavigate();
  const setAuthenticatedUser = useNTripStore((s) => s.setAuthenticatedUser);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      const parsed = consumeAuthCallbackFromHash();
      if (parsed.error) {
        if (active) setErrorMsg(t('v73.msgCallbackError'));
        return;
      }
      if (parsed.type === 'recovery') {
        navigate(lp('/reset-password'), { replace: true });
        return;
      }
      if (!parsed.hasToken && !getInMemoryAccessToken()) {
        if (active) setErrorMsg(t('v73.msgCallbackError'));
        return;
      }
      if (parsed.hasToken) {
        await syncPendingCallbackSession();
      }
      const verified = await fetchCurrentSessionUser();
      if (!active) return;
      if (!verified.ok || !verified.data) {
        setErrorMsg(t('v73.msgCallbackError'));
        return;
      }
      setAuthenticatedUser({
        id: verified.data.id,
        name: verified.data.fullName || verified.data.email.split('@')[0] || '',
        email: verified.data.email,
        role: mapServerRoleToUiRole(verified.data.role),
        rewardsPoints: 0,
      });
      navigate(lp('/account'), { replace: true });
    };
    void run();
    return () => {
      active = false;
    };
  }, [lp, navigate, setAuthenticatedUser, t]);

  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center space-y-3">
      {errorMsg ? (
        <div className="rounded-3xl bg-white border border-rose-200 p-8 space-y-4">
          <AlertTriangle className="h-8 w-8 text-rose-600 mx-auto" />
          <p className="text-sm font-semibold text-rose-800">{errorMsg}</p>
          <Link to={lp('/login')} className="inline-flex rounded-xl bg-[#0066FF] text-white px-5 py-2.5 text-xs font-semibold">
            {t('v73.signIn')}
          </Link>
        </div>
      ) : (
        <div className="rounded-3xl bg-white border border-[#E2E8F0] p-8 space-y-2">
          <ShieldCheck className="h-8 w-8 text-[#0066FF] mx-auto" />
          <h1 className="text-lg font-bold text-[#10233F]">{t('v73.callbackTitle')}</h1>
          <p className="text-xs text-[#64748B]">{t('v73.callbackSubtitle')}</p>
        </div>
      )}
    </div>
  );
}

export function AccountSettingsPage() {
  const { t, lp } = useI18n();
  const user = useNTripStore((s) => s.user);
  const showToast = useNTripStore((s) => s.showToast);
  const marketingPrefs = useNTripV6Store((s) => s.marketingPrefs);
  const updateMarketingPrefs = useNTripV6Store((s) => s.updateMarketingPrefs);
  const travelPrefs = useNTripV6Store((s) => s.travelPrefs);
  const updateTravelPrefs = useNTripV6Store((s) => s.updateTravelPrefs);

  if (!user.isSignedIn && !APP_CONFIG.allowDemoData) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <Lock className="h-8 w-8 text-[#64748B] mx-auto" />
        <h1 className="text-xl font-bold text-[#10233F]">{t('v73.accountSettings')}</h1>
        <p className="text-xs text-[#64748B]">{t('v73.loginSubtitle')}</p>
        <div className="flex items-center justify-center gap-3">
          <Link to={lp('/login')} className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-semibold">
            {t('v73.signIn')}
          </Link>
          <Link to={lp('/register')} className="rounded-xl bg-[#0066FF] text-white px-4 py-2 text-xs font-semibold">
            {t('v73.signUp')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#10233F]">{t('v73.accountSettings')}</h1>
        <Link to={lp('/account')} className="text-xs font-semibold text-[#0066FF] hover:underline">
          {t('v73.accountCenter')}
        </Link>
      </div>

      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v73.travelPrefsTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-[#475569]">{t('v73.paceLabel')}</span>
            <select
              value={travelPrefs.pace}
              onChange={(e) => {
                updateTravelPrefs({ pace: e.target.value as typeof travelPrefs.pace });
                showToast(t('v73.settingsSaved'));
              }}
              className="w-full h-10 rounded-xl border border-[#CBD5E1] px-3 bg-white"
            >
              <option value="relaxed">relaxed</option>
              <option value="balanced">balanced</option>
              <option value="packed">packed</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[#475569]">{t('v73.budgetLabel')}</span>
            <select
              value={travelPrefs.budgetBand}
              onChange={(e) => {
                updateTravelPrefs({ budgetBand: e.target.value as typeof travelPrefs.budgetBand });
                showToast(t('v73.settingsSaved'));
              }}
              className="w-full h-10 rounded-xl border border-[#CBD5E1] px-3 bg-white"
            >
              <option value="value">value</option>
              <option value="mid">mid</option>
              <option value="premium">premium</option>
            </select>
          </label>
        </div>
      </section>

      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v73.marketingPrefsTitle')}</h2>
        {(
          [
            ['emailBooking', t('v73.prefBookingEmail')],
            ['emailPayment', t('v73.prefPaymentEmail')],
            ['emailReminders', t('v73.prefReminderEmail')],
            ['emailPromotions', t('v73.prefPromoEmail')],
            ['emailLoyalty', t('v73.prefLoyaltyEmail')],
            ['unsubscribedAll', t('v73.prefUnsubAll')],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2.5 text-xs text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={marketingPrefs[key]}
              onChange={(e) => {
                updateMarketingPrefs({ [key]: e.target.checked });
                showToast(t('v73.settingsSaved'));
              }}
            />
            <span>{label}</span>
          </label>
        ))}
      </section>
    </div>
  );
}

export function AccountSecurityPage() {
  const { locale, t, lp } = useI18n();
  const navigate = useNavigate();
  const user = useNTripStore((s) => s.user);
  const clearAuthenticatedUser = useNTripStore((s) => s.clearAuthenticatedUser);
  const showToast = useNTripStore((s) => s.showToast);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const authReady = isRealAuthConfigured();

  if (!user.isSignedIn && !APP_CONFIG.allowDemoData) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <Lock className="h-8 w-8 text-[#64748B] mx-auto" />
        <h1 className="text-xl font-bold text-[#10233F]">{t('v73.accountSecurity')}</h1>
        <p className="text-xs text-[#64748B]">{t('v73.loginSubtitle')}</p>
        <Link to={lp('/login')} className="inline-flex rounded-xl bg-[#0066FF] text-white px-5 py-2.5 text-xs font-semibold">
          {t('v73.signIn')}
        </Link>
      </div>
    );
  }

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (newPassword.length < 8) {
      setStatusMsg({ ok: false, text: t('v73.errPasswordLength') });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({ ok: false, text: t('v73.errPasswordMismatch') });
      return;
    }
    const res = await updatePassword(newPassword);
    setStatusMsg({
      ok: res.ok,
      text: res.ok ? t('v73.msgPasswordUpdated') : res.status === 'DISABLED' ? t('v73.authDisabledDesc') : res.message,
    });
    if (res.ok) {
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const handleResend = async () => {
    if (!user.email) return;
    const res = await resendVerificationEmail(user.email, buildAuthCallbackUrl(locale));
    showToast(res.ok ? t('v73.msgVerifyResent') : res.message);
  };

  const handleExport = async () => {
    const res = await requestAccountDataExport();
    showToast(res.message);
  };

  const handleDelete = async () => {
    if (confirmPhrase !== 'DELETE MY ACCOUNT') return;
    const res = await requestAccountDeletion();
    showToast(res.message);
  };

  const handleSignOut = async () => {
    await signOutSession();
    clearAuthenticatedUser();
    showToast(t('v73.msgSignedOut'));
    navigate(lp('/'), { replace: true });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#10233F]">{t('v73.accountSecurity')}</h1>
        <Link to={lp('/account')} className="text-xs font-semibold text-[#0066FF] hover:underline">
          {t('v73.accountCenter')}
        </Link>
      </div>

      {!authReady && <AuthDisabledNotice />}

      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#10233F]">
            <UserCheck className="h-4 w-4 text-[#0066FF]" />
            <span>{t('v73.securitySessionTitle')}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-xs font-semibold hover:bg-[#F8FAFC]"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('v73.signOut')}
          </button>
        </div>
        <div className="text-xs text-[#475569] space-y-1">
          <div>{user.email || t('v73.guestLabel')} · {t(getRoleLabelKey(user.role))}</div>
          <p className="text-[#64748B]">{t('v73.securityRoleNote')}</p>
        </div>
        {authReady && user.email && (
          <button
            type="button"
            onClick={() => void handleResend()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EFF6FF] text-[#0066FF] px-3.5 py-2 text-xs font-semibold"
          >
            <Mail className="h-3.5 w-3.5" />
            {t('v73.resendVerifyCta')}
          </button>
        )}
      </section>

      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#10233F]">
          <KeyRound className="h-4 w-4 text-[#0066FF]" />
          <span>{t('v73.changePasswordTitle')}</span>
        </div>
        {statusMsg && (
          <div
            role={statusMsg.ok ? 'status' : 'alert'}
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              statusMsg.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {statusMsg.text}
          </div>
        )}
        <form onSubmit={handlePasswordChange} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="password"
            minLength={8}
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={t('v73.newPasswordLabel')}
            className="h-10 rounded-xl border border-[#CBD5E1] px-3 text-xs"
          />
          <input
            type="password"
            minLength={8}
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder={t('v73.confirmPasswordLabel')}
            className="h-10 rounded-xl border border-[#CBD5E1] px-3 text-xs"
          />
          <button
            type="submit"
            disabled={!authReady}
            className="sm:col-span-2 h-10 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-50 text-white text-xs font-semibold"
          >
            {t('v73.updatePasswordCta')}
          </button>
        </form>
      </section>

      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v73.dataPrivacyTitle')}</h2>
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={!authReady}
          className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-semibold disabled:opacity-50"
        >
          {t('v73.exportServerData')}
        </button>
        <div className="pt-3 border-t border-[#F1F5F9] space-y-2">
          <div className="text-xs font-bold text-rose-700">{t('v73.deleteAccountTitle')}</div>
          <p className="text-xs text-[#64748B]">{t('v73.deleteAccountNote')}</p>
          <div className="flex flex-wrap gap-2">
            <input
              value={confirmPhrase}
              onChange={(e) => setConfirmPhrase(e.target.value)}
              placeholder={t('v73.deleteConfirmPlaceholder')}
              className="flex-1 min-w-[200px] h-9 rounded-xl border border-[#CBD5E1] px-3 text-xs"
            />
            <button
              type="button"
              disabled={!authReady || confirmPhrase !== 'DELETE MY ACCOUNT'}
              onClick={() => void handleDelete()}
              className="h-9 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-4 text-xs font-semibold"
            >
              {t('v73.requestDeleteBtn')}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Protects /admin in Production / non-demo environments.
 * Strictly requires a signed-in server-verified admin or super_admin role.
 */
export function AdminRouteGuard({ children }: { children: ReactNode }) {
  const { t, lp } = useI18n();
  const user = useNTripStore((s) => s.user);
  const setAuthenticatedUser = useNTripStore((s) => s.setAuthenticatedUser);
  const setAuthHydrated = useNTripStore((s) => s.setAuthHydrated);
  const [verifiedAllowed, setVerifiedAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (APP_CONFIG.isDemoLike) {
      setVerifiedAllowed(true);
      return;
    }
    let active = true;
    const check = async () => {
      const verified = await restoreSessionOnce();
      if (!active) return;
      if (verified.ok && verified.data) {
        const mappedRole = mapServerRoleToUiRole(verified.data.role);
        setAuthenticatedUser({
          id: verified.data.id,
          name: verified.data.fullName || verified.data.email.split('@')[0] || '',
          email: verified.data.email,
          role: mappedRole,
          rewardsPoints: 0,
        });
        setVerifiedAllowed(verified.data.role === 'admin' || verified.data.role === 'super_admin');
      } else {
        setAuthHydrated(true);
        setVerifiedAllowed(false);
      }
    };
    void check();
    return () => {
      active = false;
    };
  }, [setAuthHydrated, setAuthenticatedUser, user.id, user.role]);

  if (APP_CONFIG.isDemoLike) {
    return <>{children}</>;
  }

  if (verifiedAllowed === null) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center text-sm text-[#64748B]">
        {t('v73.callbackTitle')}
      </div>
    );
  }

  if (!verifiedAllowed) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="rounded-3xl bg-white border border-rose-200 p-8 space-y-4">
          <Lock className="h-8 w-8 text-rose-600 mx-auto" />
          <h1 className="text-xl font-bold text-[#10233F]">{t('v73.errUnauthorizedTitle')}</h1>
          <p className="text-xs text-[#64748B] leading-relaxed">{t('v73.errUnauthorizedDesc')}</p>
          <div className="flex items-center justify-center gap-3">
            <Link to={lp('/login?next=/admin')} className="rounded-xl bg-[#0066FF] text-white px-4 py-2 text-xs font-semibold">
              {t('v73.signIn')}
            </Link>
            <Link to={lp('/')} className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-semibold">
              {t('common.backHome')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
