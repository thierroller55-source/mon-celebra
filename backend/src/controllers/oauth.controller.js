import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { ROLES } from '../config/constants.js';
import { setRefreshCookie } from '../services/auth.service.js';
import {
  appleAuthUrl,
  consumeOAuthState,
  createOAuthState,
  exchangeAppleCode,
  exchangeGoogleCode,
  googleAuthUrl,
  safeRedirect,
  verifyAppleIdToken,
  verifyGoogleIdToken,
} from '../services/oauth.service.js';

function errorRedirect(res, error) {
  const code = error?.code || 'OAUTH_FAILED';
  logger.error(`OAuth : ${code}`);
  const params = new URLSearchParams({ oauth_error: code });
  return res.redirect(`${env.clientUrl}/connexion?${params}`);
}

function isVerified(value) {
  return value === true || value === 'true';
}

function cleanName(value, fallback) {
  const name = typeof value === 'string' ? value.trim().slice(0, 60) : '';
  return name || fallback;
}

async function linkOAuthUser({ provider, providerId, email, emailVerified, firstName, lastName }) {
  const field = provider === 'google' ? 'googleId' : 'appleId';
  let user = await User.findOne({ [field]: providerId });

  if (!user && email) {
    user = await User.findOne({ email: String(email).trim().toLowerCase() });
  }

  if (user) {
    if (!user.isActive) {
      throw ApiError.forbidden('Ce compte est desactive.', 'ACCOUNT_DISABLED');
    }
    user[field] = providerId;
    if (email && !user.email) user.email = String(email).trim().toLowerCase();
    if (emailVerified) user.emailVerified = true;
    if (user.isGuest) user.isGuest = false;
    if (firstName && !user.firstName) user.firstName = cleanName(firstName, 'Membre');
    if (lastName && !user.lastName) user.lastName = cleanName(lastName, 'Celebra');
    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });
    return user;
  }

  if (!email) {
    throw ApiError.badRequest('Email OAuth indisponible.', 'OAUTH_EMAIL_MISSING');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const passwordHash = await User.hashPassword(crypto.randomBytes(32).toString('hex'));
  return User.create({
    firstName: cleanName(firstName, normalizedEmail.split('@')[0] || 'Membre'),
    lastName: cleanName(lastName, 'Celebra'),
    email: normalizedEmail,
    passwordHash,
    role: ROLES.USER,
    isGuest: false,
    emailVerified: Boolean(emailVerified),
    [field]: providerId,
    lastLoginAt: new Date(),
  });
}

export const oauthProviders = (_req, res) => {
  res.json({
    success: true,
    data: {
      google: env.oauth.google.enabled,
      apple: env.oauth.apple.enabled,
    },
  });
};

export const googleStart = (req, res) => {
  try {
    if (!env.oauth.google.enabled) {
      throw ApiError.serviceUnavailable(
        'Google OAuth non configure.',
        'GOOGLE_NOT_CONFIGURED',
      );
    }
    const state = createOAuthState({
      provider: 'google',
      redirect: safeRedirect(req.query.redirect),
      remember: req.query.remember === 'true' || req.query.remember === '1',
    });
    return res.redirect(googleAuthUrl(state));
  } catch (error) {
    return errorRedirect(res, error);
  }
};

export const googleCallback = async (req, res) => {
  try {
    const state = consumeOAuthState(String(req.query.state || ''), 'google');
    if (req.query.error) {
      throw ApiError.unauthorized('Connexion Google annulee.', 'GOOGLE_DENIED');
    }
    const tokens = await exchangeGoogleCode(String(req.query.code || ''));
    const claims = await verifyGoogleIdToken(tokens.id_token);
    const emailVerified = isVerified(claims.email_verified);

    if (!emailVerified || !claims.email) {
      throw ApiError.unauthorized('Email Google non verifie.', 'GOOGLE_EMAIL_UNVERIFIED');
    }

    const user = await linkOAuthUser({
      provider: 'google',
      providerId: String(claims.sub),
      email: claims.email,
      emailVerified,
      firstName: claims.given_name,
      lastName: claims.family_name,
    });

    setRefreshCookie(res, user, { remember: state.remember });
    return res.redirect(`${env.clientUrl}${state.redirect}`);
  } catch (error) {
    return errorRedirect(res, error);
  }
};

export const appleStart = (req, res) => {
  try {
    if (!env.oauth.apple.enabled) {
      throw ApiError.serviceUnavailable('Apple OAuth non configure.', 'APPLE_NOT_CONFIGURED');
    }
    const state = createOAuthState({
      provider: 'apple',
      redirect: safeRedirect(req.query.redirect),
      remember: req.query.remember === 'true' || req.query.remember === '1',
    });
    return res.redirect(appleAuthUrl(state));
  } catch (error) {
    return errorRedirect(res, error);
  }
};

export const appleCallback = async (req, res) => {
  try {
    const state = consumeOAuthState(String(req.body.state || ''), 'apple');
    if (req.body.error) {
      throw ApiError.unauthorized('Connexion Apple annulee.', 'APPLE_DENIED');
    }

    let idToken = req.body.id_token;
    if (!idToken && req.body.code) {
      const tokens = await exchangeAppleCode(String(req.body.code));
      idToken = tokens.id_token;
    }

    const claims = await verifyAppleIdToken(idToken);
    let profile = {};
    if (req.body.user) {
      try {
        profile = JSON.parse(req.body.user);
      } catch {
        profile = {};
      }
    }

    const user = await linkOAuthUser({
      provider: 'apple',
      providerId: String(claims.sub),
      email: claims.email || profile.email,
      emailVerified: isVerified(claims.email_verified),
      firstName: profile.name?.firstName,
      lastName: profile.name?.lastName,
    });

    setRefreshCookie(res, user, { remember: state.remember });
    return res.redirect(`${env.clientUrl}${state.redirect}`);
  } catch (error) {
    return errorRedirect(res, error);
  }
};
