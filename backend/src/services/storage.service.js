import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import cloudinary from 'cloudinary';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/ApiError.js';

const cloudinaryV2 = cloudinary.v2;

if (env.cloudinary.enabled) {
  cloudinaryV2.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
  logger.info('Stockage images : Cloudinary active.');
} else {
  logger.info('Stockage images : local (backend/uploads).');
}

export function isCloudinaryEnabled() {
  return env.cloudinary.enabled;
}

/**
 * Les photos d'album doivent etre stockees dans un service en ligne : le disque
 * de Vercel/Render est ephemeral. En production, on refuse tout upload d'album
 * si Cloudinary n'est pas configure (en dev/test, le stockage local reste
 * autorise pour faire tourner la suite de tests sans cle externe).
 */
export function assertOnlineAlbumStorage() {
  if (env.isProduction && !env.cloudinary.enabled) {
    throw new ApiError(
      503,
      'Le stockage en ligne des albums n’est pas configuré. Réessayez plus tard.',
      'STORAGE_NOT_CONFIGURED',
    );
  }
}

function randomName(extension) {
  const id = crypto.randomBytes(12).toString('hex');
  return `${Date.now()}-${id}.${extension}`;
}

function safeFolder(folder) {
  return String(folder || '')
    .split('/')
    .filter((segment) => /^[a-zA-Z0-9_-]+$/.test(segment))
    .slice(0, 8)
    .join('/');
}

/** Chemin local securise (anti traversee) a partir d'un publicId relatif. */
function safeLocalPath(publicId) {
  const base = path.resolve(env.uploadDir);
  const target = path.resolve(base, String(publicId));
  if (target !== base && !target.startsWith(`${base}${path.sep}`)) return null;
  return target;
}

async function uploadToLocal(buffer, { extension, folder }) {
  // Seuls les dossiers d'albums ("moncelebra/users/<userId>/albums/<albumId>")
  // creent une arborescence en local : les autres uploads restent a la racine
  // pour conserver les chemins deja existants.
  const sub = safeFolder(String(folder || '').startsWith('moncelebra/users/') ? folder : '');
  const dir = path.join(env.uploadDir, sub);
  await fs.mkdir(dir, { recursive: true });
  const filename = randomName(extension);
  const relative = sub ? `${sub}/${filename}` : filename;
  await fs.writeFile(path.join(env.uploadDir, relative), buffer);
  return {
    url: `${env.PUBLIC_BASE_URL}/uploads/${relative}`,
    publicId: relative,
    provider: 'local',
  };
}

function uploadToCloudinary(buffer, { folder }) {
  return new Promise((resolve, reject) => {
    const stream = cloudinaryV2.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          provider: 'cloudinary',
        });
      },
    );
    stream.end(buffer);
  });
}

/**
 * Stocke une image deja traitee et renvoie son URL publique + identifiant.
 * Le stockage (local ou Cloudinary) est choisi par STORAGE_DRIVER.
 */
export async function uploadImage(buffer, { folder = 'moncelebra', extension = 'webp' } = {}) {
  if (env.cloudinary.enabled) {
    return uploadToCloudinary(buffer, { folder });
  }
  return uploadToLocal(buffer, { extension, folder });
}

function uploadAudioToCloudinary(buffer, { folder, extension }) {
  return new Promise((resolve, reject) => {
    const stream = cloudinaryV2.uploader.upload_stream(
      // Cloudinary range l'audio sous la ressource "video".
      { folder, resource_type: 'video', format: extension },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          provider: 'cloudinary',
        });
      },
    );
    stream.end(buffer);
  });
}

/**
 * Stocke un fichier audio et renvoie son URL publique + identifiant.
 * Cloudinary (resource_type "video") en production, local sinon.
 */
export async function uploadAudio(buffer, { folder = 'moncelebra/music', extension = 'mp3' } = {}) {
  if (env.cloudinary.enabled) {
    return uploadAudioToCloudinary(buffer, { folder, extension });
  }
  return uploadToLocal(buffer, { extension, folder });
}

/** Supprime un fichier audio stocke (Cloudinary "video" ou fichier local). */
export async function deleteAudio(publicId) {
  if (!publicId) return false;

  if (env.cloudinary.enabled) {
    const result = await cloudinaryV2.uploader.destroy(publicId, { resource_type: 'video' });
    return result.result === 'ok';
  }

  const target = safeLocalPath(publicId);
  if (!target) return false;
  try {
    await fs.unlink(target);
    return true;
  } catch {
    return false;
  }
}

/**
 * Recupere les octets d'une image stockee (locale ou distante) afin de la
 * restituer via l'API, par exemple pour un acces same-origin (proxy affiche).
 * Evite ainsi les problemes de canvas "contamine" cote navigateur.
 */
export async function fetchImageBytes({ url, publicId }) {
  if (!url) throw new Error('Image introuvable.');

  if (!env.cloudinary.enabled) {
    // En stockage local, l'URL publique peut pointer vers un autre port que
    // celui du serveur qui genere l'image OG : on lit directement le fichier.
    let relative = publicId && !/^https?:\/\//i.test(publicId) ? publicId : null;
    if (!relative) {
      try {
        const parsed = new URL(url);
        if (parsed.origin === new URL(env.PUBLIC_BASE_URL).origin) {
          relative = decodeURIComponent(parsed.pathname.replace(/^\/uploads\//, ''));
        }
      } catch {
        relative = null;
      }
    }
    if (relative) {
      const target = safeLocalPath(relative);
      if (!target) throw new Error('Chemin image invalide.');
      return fs.readFile(target);
    }
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Echec du telechargement de l'image (${response.status}).`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** Supprime une image stockee a partir de son publicId. */
export async function deleteImage(publicId) {
  if (!publicId) return false;

  if (env.cloudinary.enabled) {
    const result = await cloudinaryV2.uploader.destroy(publicId, { resource_type: 'image' });
    return result.result === 'ok';
  }

  const target = safeLocalPath(publicId);
  if (!target) return false;
  try {
    await fs.unlink(target);
    return true;
  } catch {
    return false;
  }
}
