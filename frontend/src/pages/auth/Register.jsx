import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { authService } from '../../services/auth.service.js';
import { getErrorMessage } from '../../services/api.js';
import PasswordField from '../../components/auth/PasswordField.jsx';
import { useLocalePath } from '../../context/LocaleContext.jsx';
import GlassCard from '../../components/design-system/GlassCard.jsx';
import {
  passwordChecks,
  passwordScore,
  isStrongPassword,
  PASSWORD_POLICY_MESSAGE,
} from '../../utils/password.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STRENGTH_LABELS = ['Tres faible', 'Faible', 'Moyen', 'Bon', 'Tres bon'];
const STRENGTH_COLORS = ['bg-danger', 'bg-danger/80', 'bg-gold/70', 'bg-success/70', 'bg-success'];

export default function Register() {
  const lp = useLocalePath();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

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
      await authService.register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate('/admin/utilisateurs');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-lg text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-muted">Administration</p>
        <h1 className="mt-4 font-display text-4xl font-bold leading-tight text-ink sm:text-5xl">
          Nouvel administrateur
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
          Ce formulaire cree un acces supplementaire a l&apos;administration.
        </p>
      </div>

      <GlassCard as="section" className="mx-auto mt-8 max-w-lg p-6 sm:p-8">
        {error && (
          <p
            role="alert"
            className="mb-5 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-base text-danger"
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid gap-5 sm:grid-cols-2">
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
              <div className="mt-3 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper/70">
                    <div
                      className={`h-full rounded-full transition-all ${STRENGTH_COLORS[score - 1] || ''}`}
                      style={{ width: `${(score / 5) * 100}%` }}
                    />
                  </div>
                  <span className="min-w-[5.5rem] text-right text-sm text-muted">
                    {STRENGTH_LABELS[score - 1] || ''}
                  </span>
                </div>
                <ul className="grid gap-1.5">
                  {checks.map((rule) => (
                    <li
                      key={rule.key}
                      className={`flex items-center gap-2 text-sm ${
                        rule.ok ? 'text-success' : 'text-muted'
                      }`}
                    >
                      {rule.ok ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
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
                className={`mt-2 text-sm ${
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
      </GlassCard>

      <p className="mt-6 text-center text-base text-muted">
        Deja un compte ?{' '}
        <Link to={lp('/connexion')} className="inline-flex min-h-[44px] items-center font-semibold text-gold hover:text-gold-light">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
