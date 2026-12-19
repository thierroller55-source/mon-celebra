import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { authService } from '../../services/auth.service.js';
import { getErrorMessage } from '../../services/api.js';
import GlassCard from '../../components/design-system/GlassCard.jsx';

export default function VerifyEmail() {
  const { token } = useParams();
  const { user, refresh } = useAuth();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');
  const attempted = useRef(false);

  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;

    if (!token) {
      setStatus('error');
      setMessage('Lien de verification invalide.');
      return;
    }

    authService
      .verifyEmail(token)
      .then(async () => {
        try {
          await refresh();
        } catch {
          // Pas de session active : il se connectera apres confirmation.
        }
        setStatus('success');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(getErrorMessage(err));
      });
  }, [token, refresh]);

  return (
    <div className="min-h-[calc(100dvh-5rem)] px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <GlassCard className="space-y-4 p-6 text-center sm:p-8">
          {status === 'loading' && (
            <>
              <Loader2 size={40} className="mx-auto animate-spin text-gold" />
              <h1 className="text-3xl font-bold">Verification en cours...</h1>
              <p className="text-body-sm text-muted">
                Merci de patienter pendant la confirmation de votre adresse email.
              </p>
            </>
          )}

          {status === 'success' && (
            <>
              <CheckCircle2 size={44} className="mx-auto text-success" />
              <h1 className="text-3xl font-bold">Email confirme</h1>
              <p className="text-body-sm text-muted">
                {user?.emailVerified || user?.role === 'admin'
                  ? 'Votre adresse email a bien ete verifiee. Votre espace est desormais accessible.'
                  : 'Votre adresse email a bien ete verifiee. Vous pouvez desormais vous connecter.'}
              </p>
              {user?.emailVerified || user?.role === 'admin' ? (
                <Link to="/dashboard" className="btn-primary w-full">
                  Acceder a mon espace
                </Link>
              ) : (
                <Link to="/connexion" className="btn-primary w-full">
                  Se connecter
                </Link>
              )}
            </>
          )}

          {status === 'error' && (
            <>
              <XCircle size={44} className="mx-auto text-danger" />
              <h1 className="text-3xl font-bold">Verification impossible</h1>
              <p className="text-body-sm text-muted">
                {message || 'Le lien est invalide ou expire.'}
              </p>
              <Link to="/connexion" className="btn-primary w-full">
                Retour a la connexion
              </Link>
            </>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
