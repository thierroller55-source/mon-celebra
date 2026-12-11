import { Loader2 } from 'lucide-react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';

/**
 * Espace client reserve aux comptes reels. Un visiteur qui tente d'ouvrir une
 * page de creation/gestion est renvoye vers la connexion avec une explication.
 */
export default function ClientRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center gap-2 text-celebra-dark/75">
        <Loader2 className="animate-spin" size={20} />
        Chargement...
      </div>
    );
  }

  if (!user || user.isGuest) {
    const redirect = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/connexion?redirect=${encodeURIComponent(redirect)}&reason=account-required`}
        replace
      />
    );
  }

  return <Outlet />;
}
