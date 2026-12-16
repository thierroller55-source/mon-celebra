import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, LockKeyhole, UserRound } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { api, getErrorMessage } from '../../services/api.js';
import { authService } from '../../services/auth.service.js';
import { useLocalePath } from '../../context/LocaleContext.jsx';
import PasswordField from '../../components/auth/PasswordField.jsx';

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

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="currentColor">
      <path d="M17.05 12.54c-.02-2.26 1.85-3.35 1.94-3.4-1.06-1.55-2.71-1.76-3.3-1.78-1.4-.14-2.74.82-3.45.82-.71 0-1.8-.8-2.97-.78-1.53.02-2.94.89-3.73 2.25-1.59 2.76-.41 6.85 1.14 9.09.76 1.1 1.66 2.33 2.84 2.29 1.14-.05 1.57-.74 2.95-.74 1.37 0 1.76.74 2.96.72 1.22-.02 2-1.11 2.75-2.22.86-1.26 1.22-2.49 1.24-2.55-.03-.01-2.37-.91-2.39-3.61zM14.87 5.9c.63-.76 1.05-1.82.94-2.87-.9.04-2 .6-2.65 1.36-.58.67-1.09 1.75-.95 2.78 1 .08 2.03-.51 2.66-1.27z" />
    </svg>
  );
}

function oauthMessage(code) {
  if (code === 'GOOGLE_DENIED') return 'Connexion Google annulee.';
  if (code === 'APPLE_DENIED') return 'Connexion Apple annulee.';
  if (code === 'GOOGLE_EMAIL_UNVERIFIED') return 'Votre email Google doit etre verifie.';
  if (code === 'OAUTH_INVALID_STATE' || code === 'OAUTH_EXPIRED_STATE') {
    return 'La demande de connexion a expire. Veuillez reessayer.';
  }
  if (code === 'GOOGLE_NOT_CONFIGURED' || code === 'APPLE_NOT_CONFIGURED') {
    return 'Ce mode de connexion n\'est pas encore disponible.';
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
  const [providers, setProviders] = useState({ google: false, apple: false });
  const [error, setError] = useState(oauthError ? oauthMessage(oauthError) : '');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    authService
      .oauthProviders()
      .then((data) => {
        if (active) setProviders(data);
      })
      .catch(() => {
        if (active) setProviders({ google: false, apple: false });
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

  const startOAuth = (provider) => {
    if (!providers[provider]) {
      setError('Ce mode de connexion n\'est pas encore disponible.');
      return;
    }
    setError('');
    const params = new URLSearchParams({
      redirect: redirect || lp('/dashboard'),
      remember: String(form.remember),
    });
    window.location.assign(`${API_BASE}/auth/${provider}?${params.toString()}`);
  };

  const signupParams = new URLSearchParams();
  if (redirect) signupParams.set('redirect', redirect);
  if (accountRequired) signupParams.set('reason', 'account-required');
  const signupQuery = signupParams.toString();
  const signupPath = `${lp('/inscription')}${signupQuery ? `?${signupQuery}` : ''}`;

  return (
    <div className="flex justify-center bg-white px-4 py-10 sm:py-14">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_24px_70px_-30px_rgba(15,23,42,0.35)] sm:p-8">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-celebra-green/10 text-celebra-green">
            <UserRound size={24} aria-hidden="true" />
          </div>
          <h1 className="font-heading text-3xl font-bold text-slate-900">Bienvenue 👋</h1>
          <p className="mt-2 text-sm text-slate-500">Connectez-vous à votre compte</p>
        </div>

        {accountRequired && (
          <p className="mb-4 rounded-xl bg-celebra-gold/10 px-4 py-3 text-sm leading-relaxed text-slate-700">
            Vous devez creer un compte ou vous connecter pour creer votre evenement.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => startOAuth('google')}
            disabled={!providers.google}
            aria-disabled={!providers.google}
            title={providers.google ? 'Continuer avec Google' : 'Google OAuth non configure'}
            className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celebra-green disabled:cursor-not-allowed disabled:opacity-50"
          >
            <GoogleIcon />
            Continuer avec Google
          </button>
          <button
            type="button"
            onClick={() => startOAuth('apple')}
            disabled={!providers.apple}
            aria-disabled={!providers.apple}
            title={providers.apple ? 'Continuer avec Apple' : 'Apple OAuth non configure'}
            className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celebra-green disabled:cursor-not-allowed disabled:opacity-50"
          >
            <AppleIcon />
            Continuer avec Apple
          </button>
        </div>

        <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          ou
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        <p className="mb-4 text-center text-sm font-semibold text-slate-700">
          Connexion classique par e-mail
        </p>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate aria-busy={submitting}>
          <div>
            <label htmlFor="identifier" className="label text-slate-700">
              Email ou téléphone
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center text-slate-400"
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
                className="input h-12 border-slate-200 bg-white pl-11 text-slate-900 placeholder:text-slate-400 focus:border-celebra-green focus:ring-celebra-green"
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
            inputClassName="h-12 border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-celebra-green focus:ring-celebra-green"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                name="remember"
                checked={form.remember}
                onChange={handleChange}
                className="h-5 w-5 rounded border-slate-300 text-celebra-green focus:ring-celebra-green"
              />
              Se souvenir de moi
            </label>
            <Link
              to={lp('/mot-de-passe-oublie')}
              className="flex min-h-[44px] items-center text-sm font-medium text-celebra-green hover:underline"
            >
              Mot de passe oublié ?
            </Link>
          </div>

          <button
            type="submit"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-celebra-green px-4 text-sm font-semibold text-white shadow-lg shadow-celebra-green/20 transition hover:bg-celebra-green/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-celebra-green focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={submitting}
          >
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

        <p className="mt-6 text-center text-sm text-slate-500">
          Pas encore de compte ?{' '}
          <Link to={signupPath} className="font-semibold text-celebra-green hover:underline">
            Créer un compte
          </Link>
        </p>
      </div>
    </div>
  );
}
