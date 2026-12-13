import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { User } from '../models/User.js';

export function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  // Fallback : cookie access token (utile pour les appels navigateur)
  if (req.cookies?.accessToken) {
    return req.cookies.accessToken;
  }
  return null;
}

/** Verifie le JWT et attache l'utilisateur a la requete. */
export function verifyToken(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return next(ApiError.unauthorized());
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = { id: payload.sub, role: payload.role };
    return next();
  } catch (error) {
    const expired = error.name === 'TokenExpiredError';
    return next(
      ApiError.unauthorized(
        expired ? 'Session expiree. Reconnectez-vous.' : 'Token invalide.',
        expired ? 'SESSION_EXPIRED' : 'INVALID_TOKEN',
      ),
    );
  }
}

/**
 * Exige un compte reel et actif. Les anciens comptes anonymes (isGuest) sont
 * refuses : ils ne doivent plus creer ni gerer d'evenement.
 */
export const requireRegisteredAccount = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id).select(
    'isGuest isActive emailVerified role',
  );
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Session invalide. Reconnectez-vous.', 'INVALID_SESSION');
  }
  if (user.isGuest) {
    throw ApiError.forbidden(
      'Vous devez creer un compte ou vous connecter pour continuer.',
      'ACCOUNT_REQUIRED',
    );
  }
  req.account = user;
  next();
});

/**
 * Exige une adresse email confirmee avant d'acceder a l'espace client (API
 * evenements). Les administrateurs sont exemptes pour ne pas se verrouiller
 * hors de leur propre espace. A utiliser apres requireRegisteredAccount.
 */
export function requireVerifiedEmail(req, res, next) {
  const account = req.account;
  if (!account) {
    return next(
      ApiError.unauthorized('Session invalide. Reconnectez-vous.', 'INVALID_SESSION'),
    );
  }
  if (account.role === ROLES.ADMIN) return next();
  if (!account.emailVerified) {
    return next(
      ApiError.forbidden(
        "Confirmez votre adresse email avant d'acceder a votre espace. Ouvrez l'email de confirmation ou renvoyez-le depuis la page de confirmation.",
        'EMAIL_NOT_VERIFIED',
      ),
    );
  }
  return next();
}

/**
 * Variante tolerante : attache req.user si un token valide est present, mais
 * ne bloque JAMAIS la requete sinon. Utile pour les pages publiques qui
 * enrichissent l'affichage quand le visiteur est connecte (ex : son propre
 * RSVP sur la page d'un evenement).
 */
export function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = { id: payload.sub, role: payload.role };
  } catch {
    // Token absent/expire : on reste en anonyme, sans erreur.
  }
  return next();
}


