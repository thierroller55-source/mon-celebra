import {
  AUDIO_EXTENSION_BY_MIME_TYPE,
  AUDIO_EXTENSIONS,
  AUDIO_MIME_BY_EXTENSION,
  AUDIO_MIME_TYPES,
  MAX_AUDIO_SIZE_MB,
} from '../utils/constants.js';

const GENERIC_AUDIO_MIME = new Set(['', 'application/octet-stream', 'binary/octet-stream']);

export function getAudioExtension(filename = '') {
  const match = String(filename || '').match(/\.([a-z0-9]+)$/i);
  return match ? `.${match[1].toLowerCase()}` : '';
}

export function normalizeAudioMimeType(value = '') {
  return String(value || '').split(';')[0].trim().toLowerCase();
}

export function isAllowedAudioExtension(filename = '') {
  return AUDIO_EXTENSIONS.includes(getAudioExtension(filename));
}

export function isAllowedAudioMimeType(value = '') {
  const mime = normalizeAudioMimeType(value);
  return GENERIC_AUDIO_MIME.has(mime) || AUDIO_MIME_TYPES.includes(mime);
}

/**
 * Prepare un fichier audio pour l'upload : le navigateur mobile fournit parfois
 * un MIME vide ou generique (notamment via Fichiers/iCloud Drive). On conserve
 * le contenu et on force le type canonique deduit de l'extension.
 */
export function normalizeAudioFile(file) {
  if (!file) return { ok: false, error: 'empty' };

  const declaredMime = normalizeAudioMimeType(file.type);
  let extension = getAudioExtension(file.name);
  let mimeType = AUDIO_MIME_BY_EXTENSION[extension];

  if (!extension) {
    extension = AUDIO_EXTENSION_BY_MIME_TYPE[declaredMime] || '';
    mimeType = AUDIO_MIME_BY_EXTENSION[extension];
  }

  if (!extension || !AUDIO_EXTENSIONS.includes(extension)) {
    return { ok: false, error: 'invalidType' };
  }
  if (!GENERIC_AUDIO_MIME.has(declaredMime) && !AUDIO_MIME_TYPES.includes(declaredMime)) {
    return { ok: false, error: 'invalidType' };
  }
  if (!file.size || file.size > MAX_AUDIO_SIZE_MB * 1024 * 1024) {
    return { ok: false, error: file.size ? 'tooLarge' : 'empty' };
  }

  const filename = file.name || `musique${extension}`;
  const needsType = !declaredMime || GENERIC_AUDIO_MIME.has(declaredMime);
  const normalizedFile =
    needsType && typeof File !== 'undefined'
      ? new File([file], filename, {
          type: mimeType,
          lastModified: file.lastModified || Date.now(),
        })
      : file;

  return {
    ok: true,
    file: normalizedFile,
    extension,
    mimeType,
    filename,
  };
}

export function readAudioDuration(file, { timeout = 10000 } = {}) {
  return new Promise((resolve) => {
    if (!file || typeof URL === 'undefined' || typeof Audio === 'undefined') {
      resolve(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;
    const timer = setTimeout(() => finish(null), timeout);

    function finish(value) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      audio.load?.();
      URL.revokeObjectURL(objectUrl);
      resolve(value);
    }

    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const value = audio.duration;
      finish(Number.isFinite(value) && value > 0 ? value : null);
    };
    audio.onerror = () => finish(null);
    audio.src = objectUrl;
    audio.load?.();
  });
}
