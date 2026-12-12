import { isAllowedOrigin } from '../config/origins.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Defense anti-CSRF complementaire a SameSite=None : pour toute requete
 * modifiante (POST/PUT/PATCH/DELETE), l'en-tete Origin doit faire partie des
 * origines autorisees. Les requetes sans Origin (curl, appels serveur-a-serveur,
 * mobile) sont autorisees car aucun navigateur ne peut les forger a l'insu de
 * l'utilisateur.
 */
export function originGuard(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.headers.origin;
  if (!origin) return next();

  if (isAllowedOrigin(origin)) return next();

  // Journalise l'origine refusee pour diagnostiquer facilement un domaine
  // oublie dans CLIENT_URL (sans exposer la valeur au client).
  console.warn(
    `[origin] ${req.method} ${req.originalUrl} refuse depuis Origin=${origin}`,
  );

  return res.status(403).json({
    success: false,
    message: 'Origine non autorisee.',
    code: 'ORIGIN_DENIED',
  });
}
