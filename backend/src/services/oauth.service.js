import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const APPLE_AUTH_URL = 'https://appleid.apple.com/auth/authorize';
const APPLE_TOKEN_URL = 'https://appleid.apple.com/auth/token';
const APPLE_JWKS_URL = 'https://appleid.apple.com/auth/keys';
const STATE_TTL_MS = 10 * 60 * 1000;
const JWKS_TTL_MS = 10 * 60 * 1000;

const pendingStates = new Map();
const jwksCache = new Map();

function cleanPendingStates() {
  const now = Date.now();
  for (const [token, state] of pendingStates) {
    if (state.expiresAt <= now) pendingStates.delete(token);
  }
}

export function safeRedirect(value) {
  if (typeof value !== 'string') return '/dashboard';
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/dashboard';
  return trimmed;
}

export function createOAuthState({ provider, redirect, remember }) {
  cleanPendingStates();
  const token = crypto.randomBytes(32).toString('hex');
  pendingStates.set(token, {
    provider,
    redirect: safeRedirect(redirect),
    remember: Boolean(remember),
    expiresAt: Date.now() + STATE_TTL_MS,
  });
  return token;
}

export function consumeOAuthState(token, provider) {
  const state = pendingStates.get(token);
  if (!state || state.provider !== provider) {
    throw ApiError.badRequest('Etat OAuth invalide.', 'OAUTH_INVALID_STATE');
  }
  pendingStates.delete(token);
  if (state.expiresAt <= Date.now()) {
    throw ApiError.badRequest('Etat OAuth expire.', 'OAUTH_EXPIRED_STATE');
  }
  return state;
}

export function googleAuthUrl(state) {
  const params = new URLSearchParams({
    client_id: env.oauth.google.clientId,
    redirect_uri: env.oauth.google.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    access_type: 'online',
    prompt: 'select_account',
  });
  return `${GOOGLE_AUTH_URL}?${params}`;
}

export function appleAuthUrl(state) {
  const params = new URLSearchParams({
    client_id: env.oauth.apple.clientId,
    redirect_uri: env.oauth.apple.redirectUri,
    response_type: 'code',
    scope: 'name email',
    state,
    response_mode: 'form_post',
  });
  return `${APPLE_AUTH_URL}?${params}`;
}

async function fetchJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(10000),
      headers: { Accept: 'application/json', ...options.headers },
    });
  } catch {
    throw ApiError.serviceUnavailable(
      'Le fournisseur de connexion est temporairement indisponible.',
      'OAUTH_UNAVAILABLE',
    );
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw ApiError.unauthorized(
      'La connexion avec ce fournisseur a ete refusee.',
      'OAUTH_PROVIDER_DENIED',
    );
  }
  return body;
}

async function getPublicKey(jwksUrl, kid) {
  const cached = jwksCache.get(jwksUrl);
  let keys = cached?.keys;
  if (!cached || Date.now() - cached.fetchedAt > JWKS_TTL_MS) {
    const body = await fetchJson(jwksUrl);
    keys = Array.isArray(body.keys) ? body.keys : [];
    jwksCache.set(jwksUrl, { keys, fetchedAt: Date.now() });
  }
  const jwk = keys.find((key) => key.kid === kid) || keys[0];
  if (!jwk) {
    throw ApiError.serviceUnavailable(
      'Les cles du fournisseur sont indisponibles.',
      'OAUTH_KEYS_UNAVAILABLE',
    );
  }
  return crypto.createPublicKey({
    key: { kty: jwk.kty, n: jwk.n, e: jwk.e },
    format: 'jwk',
  });
}

async function verifyIdToken(idToken, { audience, issuers, jwksUrl }) {
  if (typeof idToken !== 'string' || !idToken) {
    throw ApiError.unauthorized('Jeton OAuth absent.', 'OAUTH_MISSING_TOKEN');
  }
  const decoded = jwt.decode(idToken, { complete: true });
  if (!decoded || decoded.header?.alg !== 'RS256') {
    throw ApiError.unauthorized('Jeton OAuth invalide.', 'OAUTH_INVALID_TOKEN');
  }
  const publicKey = await getPublicKey(jwksUrl, decoded.header.kid);
  try {
    const claims = jwt.verify(idToken, publicKey, {
      algorithms: ['RS256'],
      audience,
    });
    if (!issuers.includes(claims.iss)) {
      throw new Error('issuer');
    }
    return claims;
  } catch {
    throw ApiError.unauthorized('Jeton OAuth invalide.', 'OAUTH_INVALID_TOKEN');
  }
}

export async function verifyGoogleIdToken(idToken) {
  return verifyIdToken(idToken, {
    audience: env.oauth.google.clientId,
    issuers: ['https://accounts.google.com', 'accounts.google.com'],
    jwksUrl: GOOGLE_JWKS_URL,
  });
}

export async function verifyAppleIdToken(idToken) {
  return verifyIdToken(idToken, {
    audience: env.oauth.apple.clientId,
    issuers: ['https://appleid.apple.com'],
    jwksUrl: APPLE_JWKS_URL,
  });
}

export async function exchangeGoogleCode(code) {
  const body = await fetchJson(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.oauth.google.clientId,
      client_secret: env.oauth.google.clientSecret,
      redirect_uri: env.oauth.google.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  if (!body.id_token) {
    throw ApiError.unauthorized('Jeton OAuth absent.', 'OAUTH_MISSING_TOKEN');
  }
  return body;
}

function appleClientSecret() {
  const { teamId, keyId, privateKey, clientId } = env.oauth.apple;
  if (!teamId || !keyId || !privateKey) {
    throw ApiError.serviceUnavailable(
      'La connexion Apple n\'est pas entitle configuree.',
      'APPLE_NOT_CONFIGURED',
    );
  }
  const now = Math.floor(Date.now() / 1000);
  return jwt.sign(
    {
      iss: teamId,
      iat: now,
      exp: now + 5 * 60,
      aud: 'https://appleid.apple.com',
      sub: clientId,
    },
    privateKey.replace(/\\n/g, '\n'),
    { algorithm: 'ES256', keyid: keyId },
  );
}

export async function exchangeAppleCode(code) {
  const body = await fetchJson(APPLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: env.oauth.apple.clientId,
      client_secret: appleClientSecret(),
      redirect_uri: env.oauth.apple.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  if (!body.id_token) {
    throw ApiError.unauthorized('Jeton OAuth absent.', 'OAUTH_MISSING_TOKEN');
  }
  return body;
}
