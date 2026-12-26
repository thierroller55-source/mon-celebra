import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { ALLOWED_AUDIO_MIME, ALLOWED_IMAGE_MIME, QUOTAS } from '../config/constants.js';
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
  if (ALLOWED_AUDIO_MIME.includes(file.mimetype)) {
    return cb(null, true);
  }
  return cb(
    ApiError.badRequest(
      "Format audio non autorise. Formats acceptes : MP3, WAV, M4A, AAC, OGG.",
      'INVALID_AUDIO_TYPE',
    ),
  );
}

const maxSize = Math.min(env.MAX_FILE_SIZE_MB, QUOTAS.MAX_FILE_SIZE_MB) * 1024 * 1024;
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

/** Upload de plusieurs images pour un album (champ "photos"), max formule Pro. */
export const uploadAlbumPhotos = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxSize, files: albumHardLimit },
}).array('photos', albumHardLimit);

const audioMaxSize = QUOTAS.MAX_AUDIO_SIZE_MB * 1024 * 1024;

/** Upload d'un fichier audio (champ "audio") pour la musique d'ambiance. */
export const uploadAudio = multer({
  storage,
  fileFilter: audioFilter,
  limits: { fileSize: audioMaxSize, files: 1 },
}).single('audio');
