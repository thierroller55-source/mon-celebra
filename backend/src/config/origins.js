import { env } from './env.js';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function normalizeOrigin(origin) {
  return String(origin || '')
    .trim()
    .replace(/\/+$/, '')
    .toLowerCase();
}

/** Origines autorisees, normalisees (sans slash final, en minuscules). */
export const allowedOrigins = env.CLIENT_URL.split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

// Projets Vercel configures (ex : mon-celebra) : on autorise aussi leurs URLs
// de preview/deploiement (mon-celebra-<hash>-<team>.vercel.app) pour que les
// tests sur une preview fonctionnent sans modifier la configuration serveur.
const vercelProjects = new Set(
  allowedOrigins
    .map((origin) => {
      try {
        const { hostname, protocol } = new URL(origin);
        if (protocol !== 'https:' || !hostname.endsWith('.vercel.app')) return null;
        return hostname.slice(0, -'.vercel.app'.length);
      } catch {
        return null;
      }
    })
    .filter(Boolean),
);

function isLocalHostname(hostname) {
  return LOCAL_HOSTS.has(hostname) || hostname.endsWith('.localhost');
}

/**
 * Verifie une origine (en-tete Origin du navigateur). Regles :
 *  - correspondance exacte avec CLIENT_URL ;
 *  - en developpement/test : tout localhost/127.0.0.1, quel que soit le port ;
 *  - previews Vercel du meme projet que l'origine de production configuree.
 */
export function isAllowedOrigin(origin) {
  if (!origin) return false;

  const normalized = normalizeOrigin(origin);
  if (allowedOrigins.includes(normalized)) return true;

  let url;
  try {
    url = new URL(normalized);
  } catch {
    return false;
  }

  if (!env.isProduction && isLocalHostname(url.hostname)) {
    return true;
  }

  if (url.protocol === 'https:' && url.hostname.endsWith('.vercel.app')) {
    const project = url.hostname.slice(0, -'.vercel.app'.length);
    for (const base of vercelProjects) {
      if (project.startsWith(`${base}-`)) return true;
    }
  }

  return false;
}
