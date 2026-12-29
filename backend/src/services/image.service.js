import sharp from 'sharp';
import decodeHeic from 'heic-decode';

const DEFAULTS = {
  maxWidth: 1600,
  maxHeight: 1600,
  quality: 82,
  format: 'webp',
};

const POSTER_DEFAULTS = {
  maxWidth: 2400,
  maxHeight: 2400,
  quality: 90,
};

// Photos d'album : version haute qualite pour l'affichage plein ecran et le
// telechargement, miniature legere pour une grille rapide sur mobile.
const ALBUM_FULL_DEFAULTS = {
  maxWidth: 2400,
  maxHeight: 2400,
  quality: 90,
  format: 'webp',
};

const ALBUM_THUMB_DEFAULTS = {
  maxWidth: 640,
  maxHeight: 640,
  quality: 72,
  format: 'webp',
};

/**
 * Normalise une image uploadee : corrige l'orientation EXIF, redimensionne
 * (sans agrandir) et compresse. Sharp supprime les metadonnees par defaut,
 * ce qui retire aussi les donnees de geolocalisation EXIF (vie privee).
 *
 * @param {Buffer} buffer image brute (multer memoryStorage)
 * @returns {Promise<{ buffer: Buffer, width: number, height: number, format: string, bytes: number }>}
 */
export async function processImage(input, options = {}) {
  const { maxWidth, maxHeight, quality, format } = { ...DEFAULTS, ...options };

  const pipeline = (Buffer.isBuffer(input) ? sharp(input) : input)
    .rotate()
    .resize({ width: maxWidth, height: maxHeight, fit: 'inside', withoutEnlargement: true });

  if (format === 'webp') pipeline.webp({ quality });
  else if (format === 'jpeg') pipeline.jpeg({ quality, mozjpeg: true });
  else if (format === 'png') pipeline.png({ compressionLevel: 9 });
  else pipeline.webp({ quality });

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    width: info.width,
    height: info.height,
    format: info.format,
    bytes: info.size,
  };
}

/**
 * Traite l'affiche importee par le client en preservant sa qualite et son
 * format d'origine (JPEG, PNG ou WebP). Redimensionnement proportionnel
 * (sans recadrage ni agrandissement) et compression douce.
 *
 * @param {Buffer} buffer image brute (multer memoryStorage)
 * @returns {Promise<{ buffer: Buffer, width: number, height: number, format: string, bytes: number }>}
 */
export async function processPoster(buffer, options = {}) {
  const { maxWidth, maxHeight, quality } = { ...POSTER_DEFAULTS, ...options };

  const image = sharp(buffer).rotate();
  const meta = await image.metadata();
  const format = ['jpeg', 'png', 'webp'].includes(meta.format) ? meta.format : 'jpeg';

  const pipeline = image.resize({
    width: maxWidth,
    height: maxHeight,
    fit: 'inside',
    withoutEnlargement: true,
  });

  if (format === 'jpeg') pipeline.jpeg({ quality, mozjpeg: true });
  else if (format === 'png') pipeline.png({ compressionLevel: 9 });
  else pipeline.webp({ quality });

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    width: info.width,
    height: info.height,
    format: info.format,
    bytes: info.size,
  };
}

/**
 * Decode un fichier HEIC/HEIF (iPhone) en pixels bruts RGBA via libheif WASM,
 * puis le confie a Sharp. Independant du support HEVC du libvips du serveur.
 */
async function decodeHeicInput(buffer) {
  const decoded = await decodeHeic({ buffer });
  const expected = decoded.width * decoded.height * 4;
  if (!decoded.data || decoded.data.length < expected) {
    throw new Error('Impossible de decoder cette image HEIC.');
  }
  return sharp(Buffer.from(decoded.data.buffer, decoded.data.byteOffset, expected), {
    raw: { width: decoded.width, height: decoded.height, channels: 4 },
  });
}

/**
 * Prepare une photo d'album : version haute qualite + miniature WebP.
 * Les metadonnees (y compris les coordonnees GPS EXIF) ne sont jamais
 * recopiees : ni Sharp (.withMetadata() absent), ni le decodeur HEIC brut.
 *
 * @returns {Promise<{ full: object, thumb: object }>}
 */
export async function processAlbumPhoto(buffer, { heic = false } = {}) {
  const input = heic
    ? await decodeHeicInput(buffer)
    : Buffer.isBuffer(buffer)
      ? sharp(buffer)
      : buffer;
  const full = await processImage(input, ALBUM_FULL_DEFAULTS);
  const thumb = await processImage(sharp(full.buffer), ALBUM_THUMB_DEFAULTS);
  return { full, thumb };
}
