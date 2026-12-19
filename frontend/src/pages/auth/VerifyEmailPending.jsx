import { useEffect, useState } from 'react';
import {
  Link,
  Navigate,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { CheckCircle2, Loader2, MailWarning } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { authService } from '../../services/auth.service.js';
import { getErrorMessage } from '../../services/api.js';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import GlassCard from '../../components/design-system/GlassCard.jsx';

export default function VerifyEmailPending() {
  const { user, loading, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requested = searchParams.get('redirect');
  const redirect =
    requested && !requested.startsWith('/verifier-mon-email')
      ? requested
      : '/dashboard';

  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setInterval(() => {
      setCooldown((value) => (value <= 1 ? 0 : value - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center gap-2 text-muted">
        <Loader2 className="animate-spin" size={20} />
        Chargement...
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to={`/connexion?redirect=${encodeURIComponent(redirect)}`}
        replace
      />
    );
  }

  if (user.role === 'admin' || user.emailVerified) {
    return <Navigate to={redirect} replace />;
  }

  const handleResend = async () => {
    setError('');
    setSending(true);
    try {
      const res = await authService.resendVerification();
      setSent(true);
      setCooldown(res?.data?.retryAfterSeconds ?? 60);
    } catch (err) {
      if (err?.response?.status === 429) {
        setCooldown(err.response.data?.details?.retryAfterSeconds ?? 60);
        setError(
          'Un email a deja ete envoye recemment. Patientez avant de reessayer.',
        );
      } else {
        setError(getErrorMessage(err));
      }
    } finally {
      setSending(false);
    }
  };

  const handleCheck = async () => {
    setError('');
    setChecking(true);
    try {
      const updated = await refresh();
      if (updated?.emailVerified || updated?.role === 'admin') {
        navigate(redirect, { replace: true });
      } else {
        setError(
          "Votre email n'est pas encore confirme. Ouvrez l'email recu et cliquez sur le lien de confirmation.",
        );
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setChecking(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setConfirmingLogout(false);
      navigate('/connexion', { replace: true });
    }
  };

  return (
    <div className="min-h-[calc(100dvh-5rem)] px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <GlassCard className="space-y-4 p-6 text-center sm:p-8">
          <MailWarning size={48} className="mx-auto text-gold" />
          <h1 className="text-4xl font-bold">Confirmez votre email</h1>
          <p className="text-body-sm text-muted">
            Pour acceder a votre espace, vous devez d&apos;abord confirmer votre
            adresse email. Ouvrez l&apos;email envoye a{' '}
            <span className="font-medium text-ink">{user.email}</span> et
            cliquez sur le lien de confirmation.
          </p>

          <p className="rounded-card border border-gold/25 bg-gold/10 px-4 py-3 text-body-sm text-ink">
            Pensez a verifier vos courriers indesirables si vous ne trouvez pas
            l&apos;email.
          </p>

          {sent && (
            <p className="flex items-center justify-center gap-2 text-body-sm text-success">
              <CheckCircle2 size={16} />
              Email de confirmation renvoye.
            </p>
          )}

          {error && (
            <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 px-4 py-3 text-body-sm text-danger">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleResend}
            disabled={sending || cooldown > 0}
            className="btn-outline w-full"
          >
            {sending
              ? 'Envoi...'
              : cooldown > 0
                ? `Renvoyer dans ${cooldown} s`
                : "Renvoyer l'email de confirmation"}
          </button>

          <button
            type="button"
            onClick={handleCheck}
            disabled={checking}
            className="btn-primary w-full"
          >
            {checking ? 'Verification...' : "J'ai confirme mon email"}
          </button>

          <button
            type="button"
            onClick={() => setConfirmingLogout(true)}
            className="min-h-[44px] text-body-sm font-semibold text-muted transition hover:text-ink hover:underline"
          >
            Se deconnecter
          </button>
        </GlassCard>

        <p className="mt-4 text-center text-body-sm text-muted">
          <Link to="/" className="inline-flex min-h-[44px] items-center font-semibold text-gold hover:underline">
            Retour a l&apos;accueil
          </Link>
        </p>

        <ConfirmDialog
          open={confirmingLogout}
          title="Se deconnecter ?"
          message="Voulez-vous vraiment vous deconnecter ?"
          confirmLabel="Oui, me deconnecter"
          cancelLabel="Non, rester connecte"
          busy={loggingOut}
          onConfirm={handleLogout}
          onCancel={() => setConfirmingLogout(false)}
        />
      </div>
    </div>
  );
}
