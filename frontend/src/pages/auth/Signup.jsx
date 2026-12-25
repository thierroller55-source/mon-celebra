import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { getErrorMessage } from '../../services/api.js';
import PasswordField from '../../components/auth/PasswordField.jsx';
import GlassCard from '../../components/design-system/GlassCard.jsx';
import BrandLogo from '../../components/brand/BrandLogo.jsx';
import {
  passwordChecks,
  passwordScore,
  isStrongPassword,
  PASSWORD_POLICY_MESSAGE,
} from '../../utils/password.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STRENGTH_LABELS = ['Tres faible', 'Faible', 'Moyen', 'Bon', 'Tres bon'];
const STRENGTH_COLORS = ['bg-danger', 'bg-danger/80', 'bg-gold/70', 'bg-success/70', 'bg-success'];

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');
  const accountRequired = searchParams.get('reason') === 'account-required';

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const checks = passwordChecks(form.password);
  const score = passwordScore(form.password);
  const showMeter = form.password.length > 0;

  const validate = () => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      return 'Le prenom et le nom sont obligatoires.';
    }
    if (!EMAIL_RE.test(form.email)) {
      return 'Veuillez saisir une adresse email valide.';
    }
    if (!isStrongPassword(form.password)) {
      return PASSWORD_POLICY_MESSAGE;
    }
    if (form.password !== form.confirmPassword) {
      return 'Les mots de passe ne correspondent pas.';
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
      const result = await signup({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      setSuccess({
        email: form.email.trim(),
        emailSent: Boolean(result?.verificationEmailSent),
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-[calc(100dvh-5rem)] px-4 py-10 sm:py-16">
        <div className="mx-auto w-full max-w-md">
          <GlassCard className="space-y-4 p-6 text-center sm:p-8">
            <CheckCircle2 size={48} className="mx-auto text-success" />
            <h1 className="text-3xl font-bold">Compte cree !</h1>
            <p className="text-body-sm text-muted">
              {success.emailSent
                ? `Un email de confirmation a ete envoye a ${success.email}. Ouvrez-le et cliquez sur le lien pour verifier votre adresse.`
                : "Votre compte est cree, mais nous n'avons pas pu envoyer l'email de confirmation pour le moment. Vous pourrez le renvoyer depuis Mon compte."}
            </p>
            <p className="rounded-card border border-gold/25 bg-gold/10 px-4 py-3 text-body-sm text-ink">
              Vous devez confirmer votre adresse email avant de pouvoir acceder a
              votre espace.
            </p>
            <button
              type="button"
              className="btn-primary w-full"
              onClick={() =>
                navigate(
                  redirect
                    ? `/verifier-mon-email?redirect=${encodeURIComponent(redirect)}`
                    : '/verifier-mon-email',
                )
              }
            >
              Confirmer mon email
            </button>
          </GlassCard>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-5rem)] px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <GlassCard as="section" className="p-6 sm:p-8">
          <div className="mb-8 text-center">
            <div className="mb-4 flex justify-center">
              <BrandLogo className="h-16 w-auto sm:h-20" sizes="280px" />
            </div>
            <h1 className="text-4xl font-bold">Creer mon compte</h1>
            <p className="mt-2 text-body text-muted">
              Un compte vous permet de creer et gerer vos evenements, et de confirmer
              votre presence aux evenements.
            </p>
          </div>

          {accountRequired && (
            <p className="mb-4 rounded-card border border-gold/25 bg-gold/10 px-4 py-3 text-body-sm text-ink">
              Vous devez creer un compte ou vous connecter pour creer votre evenement.
            </p>
          )}

          {error && (
            <p role="alert" className="mb-4 rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-body-sm text-danger">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="firstName" className="label">
              Prenom
            </label>
            <input
              id="firstName"
              name="firstName"
              className="input"
              autoComplete="given-name"
              required
              value={form.firstName}
              onChange={handleChange}
            />
          </div>
          <div>
            <label htmlFor="lastName" className="label">
              Nom
            </label>
            <input
              id="lastName"
              name="lastName"
              className="input"
              autoComplete="family-name"
              required
              value={form.lastName}
              onChange={handleChange}
            />
          </div>
        </div>

        <div>
          <label htmlFor="email" className="label">
            Adresse email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="input"
            autoComplete="email"
            required
            value={form.email}
            onChange={handleChange}
          />
        </div>

        <div>
          <label htmlFor="phone" className="label">
            Telephone
          </label>
          <input
            id="phone"
            name="phone"
            className="input"
            autoComplete="tel"
            placeholder="+221 77 123 45 67"
            value={form.phone}
            onChange={handleChange}
          />
        </div>

        <PasswordField
          id="password"
          name="password"
          label="Mot de passe"
          autoComplete="new-password"
          required
          value={form.password}
          onChange={handleChange}
        >
          {showMeter && (
            <div className="mt-2 space-y-2">
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line/80">
                  <div
                    className={`h-full rounded-full transition-all ${STRENGTH_COLORS[score - 1] || ''}`}
                    style={{ width: `${(score / 5) * 100}%` }}
                  />
                </div>
                <span className="w-24 text-right text-label text-muted">
                  {STRENGTH_LABELS[score - 1] || ''}
                </span>
              </div>
              <ul className="grid gap-1">
                {checks.map((rule) => (
                  <li
                    key={rule.key}
                    className={`flex items-center gap-1.5 text-body-sm ${rule.ok ? 'text-success' : 'text-muted'}`}
                  >
                    {rule.ok ? <Check size={14} /> : <X size={14} />}
                    {rule.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </PasswordField>

        <PasswordField
          id="confirmPassword"
          name="confirmPassword"
          label="Confirmer le mot de passe"
          autoComplete="new-password"
          required
          value={form.confirmPassword}
          onChange={handleChange}
        >
          {form.confirmPassword.length > 0 && (
            <p
              className={`mt-1 text-body-sm ${
                form.password === form.confirmPassword ? 'text-success' : 'text-danger'
              }`}
            >
              {form.password === form.confirmPassword
                ? 'Les mots de passe correspondent.'
                : 'Les mots de passe ne correspondent pas.'}
            </p>
          )}
        </PasswordField>

        <button type="submit" className="btn-primary w-full" disabled={submitting}>
          {submitting ? 'Creation...' : 'Creer mon compte'}
        </button>
      </form>

      <p className="mt-6 text-center text-body-sm text-muted">
        Deja un compte ?{' '}
        <Link
          to={
            redirect
              ? `/connexion?redirect=${encodeURIComponent(redirect)}&reason=account-required`
              : '/connexion'
          }
          className="inline-flex min-h-[44px] items-center font-semibold text-gold hover:underline"
        >
          Se connecter
        </Link>
      </p>
        </GlassCard>
      </div>
    </div>
  );
}
