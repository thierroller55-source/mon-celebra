/**
 * Telechargement des photos d'album cote invite.
 * - Ordinateur : une archive ZIP pour plusieurs photos.
 * - Telephone / tablette : jamais de ZIP ; photos JPG une par une, par lots de 10.
 * - iPhone / iPad : Web Share API avec fichiers (« Enregistrer les images » -> Photos).
 * - Android / autres : telechargement direct de chaque .jpg dans la galerie.
 */

export const DOWNLOAD_BATCH_SIZE = 10;

export function isAppleTouchDevice(
  nav = typeof navigator === 'undefined' ? null : navigator,
) {
  if (!nav) return false;
  const ua = String(nav.userAgent || '');
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ se declare "Macintosh" mais est un appareil tactile.
  return /Macintosh/i.test(ua) && (nav.maxTouchPoints || 0) > 1;
}

export function isMobileOrTabletDevice(
  nav = typeof navigator === 'undefined' ? null : navigator,
  win = typeof window === 'undefined' ? null : window,
) {
  if (!nav) return false;
  const ua = String(nav.userAgent || '');
  if (/Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|PlayBook|BB10/i.test(ua)) return true;
  if (isAppleTouchDevice(nav)) return true;
  const coarse =
    typeof win?.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches;
  const smallScreen = win ? Math.min(win.innerWidth || 0, win.innerHeight || 0) <= 1180 : false;
  return Boolean(coarse && (nav.maxTouchPoints || 0) > 1 && smallScreen);
}

/** Verifie que le navigateur sait partager de vrais fichiers (iOS / Safari / Chrome). */
export function supportsFileSharing(
  nav = typeof navigator === 'undefined' ? null : navigator,
) {
  if (!nav || typeof nav.share !== 'function' || typeof nav.canShare !== 'function') {
    return false;
  }
  try {
    const sample = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], 'test.jpg', {
      type: 'image/jpeg',
    });
    return Boolean(nav.canShare({ files: [sample] }));
  } catch {
    return false;
  }
}

export function photoFilename(albumName, order = 0) {
  const base = String(albumName ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 80) || 'album';
  return `${String(order + 1).padStart(3, '0')}-${base}.jpg`;
}

export function chunkPhotos(ids = [], size = DOWNLOAD_BATCH_SIZE) {
  const step = Math.max(1, Number(size) || DOWNLOAD_BATCH_SIZE);
  const result = [];
  for (let i = 0; i < ids.length; i += step) {
    result.push(ids.slice(i, i + step));
  }
  return result;
}

function filenameFromDisposition(header) {
  const match = /filename="?([^";]+)"?/i.exec(header || '');
  return match?.[1] || null;
}

/**
 * Recupere une photo en JPG (conversion cote serveur) et la retourne sous
 * forme de File nommee, prete pour navigator.share({ files }) ou <a download>.
 */
export async function fetchPhotoFile(url, fallbackIndex = 0) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Impossible de telecharger la photo ${fallbackIndex + 1}.`);
  const blob = await res.blob();
  const name = filenameFromDisposition(res.headers.get('content-disposition')) ||
    `${String(fallbackIndex + 1).padStart(3, '0')}-photo.jpg`;
  const jpgName = /\.jpe?g$/i.test(name) ? name : `${name.replace(/\.[^.]+$/, '')}.jpg`;
  if (typeof File === 'function') {
    return new File([blob], jpgName, { type: 'image/jpeg' });
  }
  const file = blob;
  file.name = jpgName;
  return file;
}

/** Declenche l'enregistrement direct d'un fichier dans la galerie / Telechargements. */
export function saveFileDirect(file, delayMs = 0) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name || 'photo.jpg';
    link.rel = 'noopener';
    document.body.appendChild(link);
    const finish = () => {
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      if (delayMs > 0) window.setTimeout(resolve, delayMs);
      else resolve();
    };
    try {
      link.click();
      finish();
    } catch (error) {
      URL.revokeObjectURL(url);
      link.remove();
      reject(error);
    }
  });
}

export function saveBlobDirect(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'album.zip';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
