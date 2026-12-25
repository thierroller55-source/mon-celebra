import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { authService } from '../../services/auth.service.js';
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

const STRENGTH_LABELS = ['Tres faible', 'Faible', 'Moyen', 'Bon', 'Tres bon'];
const STRENGTH_COLORS = ['bg-danger', 'bg-danger/80', 'bg-gold/70', 'bg-success/70', 'bg-success'];

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const checks = passwordChecks(form.password);
  const score = passwordScore(form.password);
  const showMeter = form.password.length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isStrongPassword(form.password)) {
      setError(PASSWORD_POLICY_MESSAGE);
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await authService.resetPassword(token, form.password);
      navigate('/connexion', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-5rem)] px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <GlassCard as="section" className="p-6 sm:p-8">
          <div className="mb-8 text-center">
            <div className="mb-4 flex justify-center">
              <BrandLogo className="h-16 w-auto sm:h-20" sizes="280px" />
            </div>
            <h1 className="text-4xl font-bold">Nouveau mot de passe</h1>
          </div>

          {error && (
            <p role="alert" className="mb-4 rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-body-sm text-danger">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <PasswordField
              id="password"
              name="password"
              label="Nouveau mot de passe"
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
                <p className={`mt-1 text-body-sm ${form.password === form.confirmPassword ? 'text-success' : 'text-danger'}`}>
                  {form.password === form.confirmPassword
                    ? 'Les mots de passe correspondent.'
                    : 'Les mots de passe ne correspondent pas.'}
                </p>
              )}
            </PasswordField>

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? 'Mise a jour...' : 'Reinitialiser le mot de passe'}
            </button>
          </form>

          <p className="mt-6 text-center text-body-sm text-muted">
            <Link to="/connexion" className="inline-flex min-h-[44px] items-center font-semibold text-gold hover:underline">
              Retour a la connexion
            </Link>
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
