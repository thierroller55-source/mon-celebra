import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, LockKeyhole, UserRound } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { api, getErrorMessage } from '../../services/api.js';
import { authService } from '../../services/auth.service.js';
import { useLocalePath } from '../../context/LocaleContext.jsx';
import PasswordField from '../../components/auth/PasswordField.jsx';
import GlassCard from '../../components/design-system/GlassCard.jsx';
import BrandLogo from '../../components/brand/BrandLogo.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s().-]{6,30}$/;
const API_BASE = (api.defaults.baseURL || '/api').replace(/\/$/, '');

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="h-5 w-5">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function oauthMessage(code) {
  if (code === 'GOOGLE_DENIED') return 'Connexion Google annulee.';
  if (code === 'GOOGLE_EMAIL_UNVERIFIED') return 'Votre email Google doit etre verifie.';
  if (code === 'OAUTH_INVALID_STATE' || code === 'OAUTH_EXPIRED_STATE') {
    return 'La demande de connexion a expire. Veuillez reessayer.';
  }
  if (code === 'GOOGLE_NOT_CONFIGURED') {
    return "Ce mode de connexion n'est pas encore disponible.";
  }
  return 'La connexion a echoue. Veuillez reessayer.';
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const lp = useLocalePath();
  const [searchParams] = useSearchParams();
  const requestedRedirect = searchParams.get('redirect');
  const redirect =
    requestedRedirect?.startsWith('/') && !requestedRedirect.startsWith('//')
      ? requestedRedirect
      : '';
  const accountRequired = searchParams.get('reason') === 'account-required';
  const oauthError = searchParams.get('oauth_error');
  const [form, setForm] = useState({ identifier: '', password: '', remember: false });
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [error, setError] = useState(oauthError ? oauthMessage(oauthError) : '');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    authService
      .oauthProviders()
      .then((data) => {
        if (active) setGoogleEnabled(Boolean(data?.google));
      })
      .catch(() => {
        if (active) setGoogleEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) =>
    setForm((f) => ({
      ...f,
      [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
    }));

  const validate = () => {
    const value = form.identifier.trim();
    const digits = value.replace(/\D/g, '');
    const validIdentifier =
      EMAIL_RE.test(value) || (PHONE_RE.test(value) && digits.length >= 6 && digits.length <= 15);
    if (!validIdentifier) {
      return 'Veuillez saisir une adresse email ou un numero de telephone valide.';
    }
    if (!form.password) {
      return 'Le mot de passe est obligatoire.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const signedIn = await login({
        identifier: form.identifier.trim(),
        password: form.password,
        remember: form.remember,
      });
      if (redirect) {
        navigate(redirect, { replace: true });
      } else {
        navigate(signedIn?.role === 'admin' ? lp('/admin') : lp('/dashboard'));
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const startGoogle = () => {
    if (!googleEnabled) {
      setError("La connexion Google n'est pas encore disponible.");
      return;
    }
    setError('');
    const params = new URLSearchParams({
      redirect: redirect || lp('/dashboard'),
      remember: String(form.remember),
    });
    window.location.assign(`${API_BASE}/auth/google?${params.toString()}`);
  };

  const signupParams = new URLSearchParams();
  if (redirect) signupParams.set('redirect', redirect);
  if (accountRequired) signupParams.set('reason', 'account-required');
  const signupQuery = signupParams.toString();
  const signupPath = `${lp('/inscription')}${signupQuery ? `?${signupQuery}` : ''}`;

  return (
    <div className="min-h-[calc(100dvh-5rem)] px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <GlassCard as="section" className="p-6 sm:p-8">
          <div className="mb-8 text-center">
            <div className="mb-4 flex justify-center">
              <BrandLogo className="h-16 w-auto sm:h-20" sizes="280px" />
            </div>
            <h1 className="text-4xl font-bold">Bienvenue</h1>
            <p className="mt-2 text-body text-muted">Connectez-vous à votre compte.</p>
          </div>

          {accountRequired && (
            <p className="mb-4 rounded-card border border-gold/25 bg-gold/10 px-4 py-3 text-body-sm text-ink">
              Vous devez creer un compte ou vous connecter pour creer votre evenement.
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mb-4 rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-body-sm text-danger"
            >
              {error}
            </p>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={startGoogle}
              disabled={!googleEnabled}
              aria-disabled={!googleEnabled}
              title={googleEnabled ? 'Continuer avec Google' : 'Connexion Google non configuree'}
              className="btn-outline w-full bg-surface-solid/60"
            >
              <GoogleIcon />
              Continuer avec Google
            </button>
          </div>

          <div className="my-6 flex items-center gap-3 text-label uppercase tracking-label text-muted">
            <span className="h-px flex-1 bg-line" />
            ou
            <span className="h-px flex-1 bg-line" />
          </div>

          <p className="mb-4 text-center font-ui text-body-sm font-semibold text-muted">
            Connexion classique par e-mail
          </p>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate aria-busy={submitting}>
            <div>
              <label htmlFor="identifier" className="label">
                Email ou téléphone
              </label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center text-muted"
                >
                  <UserRound size={18} />
                </span>
                <input
                  id="identifier"
                  name="identifier"
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  placeholder="Email ou téléphone"
                  className="input pl-11"
                  value={form.identifier}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <PasswordField
              id="password"
              name="password"
              label="Mot de passe"
              autoComplete="current-password"
              placeholder="Mot de passe"
              required
              value={form.password}
              onChange={handleChange}
              icon={<LockKeyhole size={18} />}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-body-sm text-muted">
                <input
                  type="checkbox"
                  name="remember"
                  checked={form.remember}
                  onChange={handleChange}
                  className="h-11 w-11 rounded border-line bg-surface-solid/60 text-gold focus:ring-gold"
                />
                Se souvenir de moi
              </label>
              <Link
                to={lp('/mot-de-passe-oublie')}
                className="flex min-h-[44px] items-center text-body-sm font-semibold text-gold hover:underline"
              >
                Mot de passe oublié ?
              </Link>
            </div>

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  Connexion...
                </>
              ) : (
                'Se connecter'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-body-sm text-muted">
            Pas encore de compte ?{' '}
            <Link to={signupPath} className="inline-flex min-h-[44px] items-center font-semibold text-gold hover:underline">
              Créer un compte
            </Link>
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
