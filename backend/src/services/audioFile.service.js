import path from 'node:path';
import {
  ALLOWED_AUDIO_EXT,
  AUDIO_MIME_BY_EXT,
} from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

const FORMAT_BY_KIND = Object.freeze({
  mp3: { extension: '.mp3', mimeType: 'audio/mpeg' },
  wav: { extension: '.wav', mimeType: 'audio/wav' },
  m4a: { extension: '.m4a', mimeType: 'audio/mp4' },
  aac: { extension: '.aac', mimeType: 'audio/aac' },
  ogg: { extension: '.ogg', mimeType: 'audio/ogg' },
  webm: { extension: '.webm', mimeType: 'audio/webm' },
});

function hasMp3Signature(buffer) {
  if (buffer.length < 4) return false;
  if (buffer.subarray(0, 3).toString('ascii') === 'ID3') {
    return buffer.length >= 128;
  }
  // Synchronization frame MPEG audio : 11 bits a 1, couche et version valides.
  return (
    buffer[0] === 0xff &&
    (buffer[1] & 0xe0) === 0xe0 &&
    (buffer[1] & 0x18) !== 0x08 &&
    (buffer[1] & 0x06) !== 0
  );
}

function hasWavSignature(buffer) {
  return (
    buffer.length >= 44 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WAVE'
  );
}

function hasAdtsSignature(buffer) {
  // ADTS : synchro 12 bits, MPEG-4/MPEG-2, couche 0.
  return (
    buffer.length >= 7 &&
    buffer[0] === 0xff &&
    (buffer[1] & 0xf6) === 0xf0
  );
}

function hasOggSignature(buffer) {
  if (buffer.length < 4 || buffer.subarray(0, 4).toString('ascii') !== 'OggS') {
    return false;
  }
  const head = buffer.subarray(0, Math.min(buffer.length, 256 * 1024));
  const videoMarkers = ['theora', 'Dirac', 'VP80', 'VP90'].map((m) => Buffer.from(m, 'ascii'));
  if (videoMarkers.some((marker) => head.includes(marker))) return false;
  return ['vorbis', 'Opus', 'Speex', 'FLAC', 'fLaC'].some((marker) =>
    head.includes(Buffer.from(marker, 'ascii')),
  );
}

function hasWebmSignature(buffer) {
  const isEbml =
    buffer.length >= 4 &&
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3;
  if (!isEbml) return false;

  const videoMarkers = ['V_VP8', 'V_VP9', 'V_AV1'].map((m) => Buffer.from(m, 'ascii'));
  if (videoMarkers.some((marker) => buffer.includes(marker))) return false;
  return ['A_OPUS', 'A_VORBIS', 'A_AAC'].some((marker) =>
    buffer.includes(Buffer.from(marker, 'ascii')),
  );
}

const MP4_EXPLICIT_AUDIO_BRANDS = new Set(['M4A ', 'M4B ']);
const MP4_GENERIC_BRANDS = new Set(['mp42', 'mp41', 'isom', 'iso2', 'iso5', 'iso6']);
const MP4_VIDEO_BRANDS = new Set([
  'avc1',
  'avc3',
  'hvc1',
  'hev1',
  'vp09',
  'av01',
  'mp4v',
]);
const MP4_AUDIO_SAMPLE_CODES = ['mp4a', 'alac', 'Opus', 'vorbis', 'fLaC', 'lpcm'].map(
  (code) => Buffer.from(code, 'ascii'),
);

function hasMp4AudioSignature(buffer) {
  if (buffer.length < 16 || buffer.subarray(4, 8).toString('ascii') !== 'ftyp') {
    return false;
  }

  const boxSize = buffer.readUInt32BE(0);
  const compatibleEnd = Math.min(boxSize, buffer.length);
  const brands = [buffer.subarray(8, 12).toString('ascii')];
  for (let offset = 16; offset + 4 <= compatibleEnd; offset += 4) {
    brands.push(buffer.subarray(offset, offset + 4).toString('ascii'));
  }

  if (brands.some((brand) => MP4_VIDEO_BRANDS.has(brand))) return false;
  if (brands.some((brand) => MP4_EXPLICIT_AUDIO_BRANDS.has(brand))) return true;
  if (!brands.some((brand) => MP4_GENERIC_BRANDS.has(brand))) return false;

  // isom/mp42/mp41 peuvent contenir de la video : on exige une piste audio reelle.
  return MP4_AUDIO_SAMPLE_CODES.some((code) => buffer.includes(code));
}

export function detectAudioKind(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;
  if (hasWavSignature(buffer)) return 'wav';
  if (hasOggSignature(buffer)) return 'ogg';
  if (hasWebmSignature(buffer)) return 'webm';
  if (hasMp3Signature(buffer)) return 'mp3';
  if (hasAdtsSignature(buffer)) return 'aac';
  if (hasMp4AudioSignature(buffer)) return 'm4a';
  return null;
}

/**
 * Verifie le fichier recu par multer : extension autorisee, taille deja portee
 * par multer, puis signature binaire reelle pour refuser les fichiers renommes
 * ou les faux types MIME.
 */
export function inspectAudioUpload(file) {
  const filename = String(file?.originalname || '');
  const extension = path.extname(filename).toLowerCase();
  if (extension && !ALLOWED_AUDIO_EXT.includes(extension)) {
    throw ApiError.badRequest(
      'Format audio non autorise. Formats acceptes : MP3, WAV, M4A, AAC, OGG, WebM.',
      'INVALID_AUDIO_TYPE',
    );
  }
  const kind = detectAudioKind(file.buffer);
  if (!kind) {
    throw ApiError.badRequest(
      'Le fichier ne semble pas etre un fichier audio valide. Utilisez MP3, WAV, M4A, AAC, OGG ou WebM.',
      'INVALID_AUDIO_FILE',
    );
  }

  const format = FORMAT_BY_KIND[kind];
  const declaredMime = String(file.mimetype || '').split(';')[0].trim().toLowerCase();
  return {
    extension: format.extension,
    mimeType: AUDIO_MIME_BY_EXT[format.extension] || format.mimeType,
    kind,
    declaredMime,
  };
}
