export const SHARE_TARGET_CACHE = 'celebra-share-target';
export const SHARE_AUDIO_KEY = '/shared-audio';

function safeDecode(value) {
  try {
    return decodeURIComponent(value || '');
  } catch {
    return value || '';
  }
}

/** Lit puis consomme le fichier depose par la cible de partage PWA. */
export async function readSharedAudioFile() {
  if (typeof caches === 'undefined') return null;
  const cache = await caches.open(SHARE_TARGET_CACHE);
  const response = await cache.match(SHARE_AUDIO_KEY);
  if (!response) return null;

  const blob = await response.blob();
  await cache.delete(SHARE_AUDIO_KEY);
  const name = safeDecode(response.headers.get('x-file-name')) || 'musique';
  const type = response.headers.get('x-file-type') || blob.type || 'application/octet-stream';
  const lastModified = Number(response.headers.get('x-file-last-modified')) || Date.now();

  return new File([blob], name, { type, lastModified });
}

export async function clearSharedAudioFile() {
  if (typeof caches === 'undefined') return;
  const cache = await caches.open(SHARE_TARGET_CACHE);
  await cache.delete(SHARE_AUDIO_KEY);
}
