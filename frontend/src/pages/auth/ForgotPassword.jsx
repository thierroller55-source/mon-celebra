import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authService } from '../../services/auth.service.js';
import { getErrorMessage } from '../../services/api.js';
import GlassCard from '../../components/design-system/GlassCard.jsx';
import BrandLogo from '../../components/brand/BrandLogo.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setError('Veuillez saisir une adresse email valide.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await authService.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div className="min-h-[calc(100dvh-5rem)] px-4 py-10 sm:py-16">
        <div className="mx-auto w-full max-w-md">
          <GlassCard className="space-y-4 p-6 text-center sm:p-8">
            <div className="flex justify-center">
              <BrandLogo className="h-14 w-auto sm:h-16" sizes="240px" />
            </div>
            <h1 className="text-3xl font-bold">Demande envoyee</h1>
            <p className="text-body-sm text-muted">
              Si un compte existe pour <strong className="text-ink">{email}</strong>, un lien de
              reinitialisation vient d&apos;etre envoye.
            </p>
            <Link to="/connexion" className="btn-primary w-full">
              Retour a la connexion
            </Link>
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
            <h1 className="text-4xl font-bold">Mot de passe oublie</h1>
            <p className="mt-2 text-body text-muted">
              Saisissez votre email pour recevoir un lien de reinitialisation.
            </p>
          </div>

          {error && (
            <p role="alert" className="mb-4 rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-body-sm text-danger">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="label">
                Adresse email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? 'Envoi...' : 'Envoyer le lien'}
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
