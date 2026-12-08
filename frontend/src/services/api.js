import axios from 'axios';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

/**
 * En production, on privilegie le proxy same-origin `/api` (rewrite Vercel)
 * afin que le cookie httpOnly de session reste first-party. Sinon Safari et
 * Chrome mobile bloquent le cookie tiers et le refresh echoue a chaque visite.
 * VITE_API_URL reste utilise en developpement local (backend Render ou autre).
 */
export function resolveApiBaseUrl(configured, location) {
  if (!configured) return '/api';
  const loc = location ?? (typeof window !== 'undefined' ? window.location : null);
  if (!loc) return configured;
  try {
    const target = new URL(configured, loc.origin);
    const isLocal = LOCAL_HOSTS.has(loc.hostname);
    if (!isLocal && target.origin !== loc.origin) return '/api';
    return configured;
  } catch {
    return '/api';
  }
}

const baseURL = resolveApiBaseUrl(import.meta.env?.VITE_API_URL);

export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 20000,
});

let accessToken = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function clearAccessToken() {
  accessToken = null;
}

// Permet au contexte d'authentification de rouvrir une session invite quand le
// refresh cookie a disparu (cookie tiers, expiration). Renvoie un access token.
let guestReauth = null;
export function setGuestReauthHandler(handler) {
  guestReauth = handler;
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Un access token expire (401) declenche une seule tentative de refresh via le
// cookie httpOnly, puis la requete d'origine est rejouee automatiquement.
let refreshPromise = null;
let reauthPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    const isAuthEndpoint = config?.url?.includes('/auth/');

    if (response?.status === 401 && config && !config._retry && !isAuthEndpoint) {
      config._retry = true;
      try {
        refreshPromise =
          refreshPromise ||
          api.post('/auth/refresh').finally(() => {
            refreshPromise = null;
          });
        const { data } = await refreshPromise;
        setAccessToken(data.data.accessToken);
        config.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api(config);
      } catch {
        clearAccessToken();
        // Cookie de refresh indisponible : on retente une session invite si
        // l'utilisateur courant est un invite, plutot que de laisser l'app
        // envoyer des requetes sans token ("Authentification requise.").
        if (guestReauth) {
          try {
            reauthPromise =
              reauthPromise ||
              Promise.resolve(guestReauth()).finally(() => {
                reauthPromise = null;
              });
            const token = await reauthPromise;
            if (token) {
              config.headers.Authorization = `Bearer ${token}`;
              return api(config);
            }
          } catch {
            // La reauthentification invite a echoue : on laisse l'erreur 401.
          }
        }
      }
    }

    return Promise.reject(error);
  },
);

/**
 * Transforme une erreur Axios en message comprehensible pour l'utilisateur.
 * Ne jamais afficher d'erreur technique brute.
 */
export function getErrorMessage(error) {
  const data = error?.response?.data;
  // Priorite au detail de validation (message de champ precis) pour un retour
  // utilisateur actionnable plutot que "Formulaire invalide.".
  const detailMessage = data?.details?.[0]?.message;
  if (detailMessage) return detailMessage;

  const apiMessage = data?.message;
  if (apiMessage) return apiMessage;

  if (error?.code === 'ECONNABORTED') {
    return 'Le serveur met trop de temps a repondre. Veuillez reessayer.';
  }
  if (!error?.response) {
    return 'Impossible de contacter le serveur. Verifiez votre connexion internet.';
  }
  return 'Une erreur est survenue. Veuillez reessayer dans quelques instants.';
}

/**
 * Extrait les erreurs de validation par champ.
 * Les details de formulaire sont prefixes par "details." ; on ne retourne que
 * ceux-la, indexes par cle de champ (ex: { graduateName: 'Ce champ est obligatoire.' }).
 */
export function getFieldErrors(error) {
  const details = error?.response?.data?.details;
  if (!Array.isArray(details)) return {};

  return details.reduce((acc, item) => {
    const field = item?.field;
    if (typeof field === 'string' && field.startsWith('details.')) {
      acc[field.slice('details.'.length)] = item.message;
    }
    return acc;
  }, {});
}
