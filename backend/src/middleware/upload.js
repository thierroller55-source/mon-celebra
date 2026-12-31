import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import {
  ALLOWED_ALBUM_IMAGE_EXT,
  ALLOWED_ALBUM_IMAGE_MIME,
  ALLOWED_AUDIO_EXT,
  ALLOWED_AUDIO_MIME,
  ALLOWED_IMAGE_MIME,
  QUOTAS,
} from '../config/constants.js';
import { PLAN_CATALOG, PLAN_IDS } from '../config/plans.js';

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  if (ALLOWED_IMAGE_MIME.includes(file.mimetype)) {
    return cb(null, true);
  }
  return cb(
    ApiError.badRequest(
      "Format d'image non autorise. Formats acceptes : JPEG, PNG, WebP.",
      'INVALID_FILE_TYPE',
    ),
  );
}

function audioFilter(req, file, cb) {
  const mime = String(file.mimetype || '').split(';')[0].trim().toLowerCase();
  const extension = path.extname(String(file.originalname || '')).toLowerCase();
  const genericMime = ['', 'application/octet-stream', 'binary/octet-stream'].includes(mime);
  const mimeAllowed = ALLOWED_AUDIO_MIME.includes(mime);
  const extensionAllowed = ALLOWED_AUDIO_EXT.includes(extension);

  // Les navigateurs mobiles peuvent envoyer un MIME vide/generique pour un
  // fichier .m4a/.mp3 venant de Fichiers ou iCloud Drive : on laisse passer
  // l'extension autorisee, puis le controlleur verifie la signature reelle.
  if (mimeAllowed || (extensionAllowed && (genericMime || mime.startsWith('audio/')))) {
    return cb(null, true);
  }
  if (extension && !extensionAllowed) {
    return cb(
      ApiError.badRequest(
        'Format audio non autorise. Formats acceptes : MP3, WAV, M4A, AAC, OGG, WebM.',
        'INVALID_AUDIO_TYPE',
      ),
    );
  }
  return cb(
    ApiError.badRequest(
      'Format audio non autorise. Formats acceptes : MP3, WAV, M4A, AAC, OGG, WebM.',
      'INVALID_AUDIO_TYPE',
    ),
  );
}

function albumFileFilter(req, file, cb) {
  const ext = path.extname(String(file.originalname || '')).toLowerCase();
  if (ALLOWED_ALBUM_IMAGE_MIME.includes(file.mimetype) || ALLOWED_ALBUM_IMAGE_EXT.includes(ext)) {
    return cb(null, true);
  }
  return cb(
    ApiError.badRequest(
      'Format non autorisé. Formats acceptés : JPG, PNG, HEIC et WebP (10 Mo max par photo).',
      'INVALID_FILE_TYPE',
    ),
  );
}

const maxSize = Math.min(env.MAX_FILE_SIZE_MB, QUOTAS.MAX_FILE_SIZE_MB) * 1024 * 1024;
const albumMaxSize = QUOTAS.MAX_ALBUM_FILE_SIZE_MB * 1024 * 1024;
const posterMaxSize = QUOTAS.MAX_POSTER_SIZE_MB * 1024 * 1024;
// Multer doit accepter le maximum toutes formules confondues : le quota reel
// est applique ensuite dans event.service.
const galleryHardLimit = PLAN_CATALOG[PLAN_IDS.PRO].limits.maxPhotosPerEvent;
const albumHardLimit = PLAN_CATALOG[PLAN_IDS.PRO].limits.maxAlbumPhotos;

/** Upload d'une image unique (champ "image"). */
export const uploadSingle = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxSize, files: 1 },
}).single('image');

/** Upload de l'affiche (champ "image"), limite dediee haute qualite. */
export const uploadPoster = multer({
  storage,
  fileFilter,
  limits: { fileSize: posterMaxSize, files: 1 },
}).single('image');

/** Upload de plusieurs images (champ "photos"), max galerie. */
export const uploadMultiple = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxSize, files: galleryHardLimit },
}).array('photos', galleryHardLimit);

/** Upload de plusieurs images pour un album (JPG/PNG/HEIC/WebP, 10 Mo max). */
export const uploadAlbumPhotos = multer({
  storage,
  fileFilter: albumFileFilter,
  limits: { fileSize: albumMaxSize, files: albumHardLimit },
}).array('photos', albumHardLimit);

const audioMaxSize = QUOTAS.MAX_AUDIO_SIZE_MB * 1024 * 1024;

/** Upload d'un fichier audio (champ "audio") pour la musique d'ambiance. */
export const uploadAudio = multer({
  storage,
  fileFilter: audioFilter,
  limits: { fileSize: audioMaxSize, files: 1 },
}).single('audio');
