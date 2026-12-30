import crypto from 'node:crypto';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';

import { Album } from '../models/Album.js';
import { Event } from '../models/Event.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { slugify } from '../utils/slugify.js';
import { logger } from '../utils/logger.js';
import { EVENT_STATUS, QUOTAS } from '../config/constants.js';
import { DAY_MS, PLAN_CATALOG, PLAN_IDS, getEntitlements } from '../config/plans.js';
import { countActiveEventPasses } from './plan.service.js';
import { processAlbumPhoto } from './image.service.js';
import {
  assertOnlineAlbumStorage,
  uploadImage,
  deleteImage,
  fetchImageBytes,
} from './storage.service.js';
import { composeAlbumOgImage, withShareVersion } from './ogImage.service.js';
import { buildZip } from './zip.service.js';

const ACTIVE_EVENT_STATUSES = [
  EVENT_STATUS.DRAFT,
  EVENT_STATUS.PUBLISHED,
  EVENT_STATUS.UNPUBLISHED,
];

/**
 * Determines the effective photo limit per album (server-side, non-bypassable):
 * the best entitlement among the account plan and any active Event Pass /
 * legacy premium event owned by this user. The limit applies to EACH album
 * independently (30 / 50 / 100 photos per album).
 */
export async function getAlbumEntitlements(ownerId) {
  const user = await User.findById(ownerId).select('plan proUntil premiumUntil');
  let best = getEntitlements(user);
  const proLimit = PLAN_CATALOG[PLAN_IDS.PRO].limits.maxAlbumPhotos;
  if (best.limits.maxAlbumPhotos >= proLimit) return best;

  const [activePasses, legacyCount] = await Promise.all([
    countActiveEventPasses(ownerId),
    Event.countDocuments({ ownerId, legacy: true, status: { $in: ACTIVE_EVENT_STATUSES } }),
  ]);

  if (activePasses > 0) {
    const pass = getEntitlements(null, {
      plan: PLAN_IDS.EVENT_PASS,
      premiumUntil: new Date(Date.now() + DAY_MS),
    });
    if (pass.limits.maxAlbumPhotos > best.limits.maxAlbumPhotos) best = pass;
  }
  if (legacyCount > 0) {
    const legacy = getEntitlements(null, { legacy: true });
    if (legacy.limits.maxAlbumPhotos > best.limits.maxAlbumPhotos) best = legacy;
  }

  return best;
}

export async function getAlbumQuota(albumOrOwner) {
  const ownerId = albumOrOwner?.ownerId || albumOrOwner;
  const used = Array.isArray(albumOrOwner?.photos)
    ? albumOrOwner.photos.length
    : Array.isArray(albumOrOwner)
      ? albumOrOwner.length
      : 0;
  const entitlements = await getAlbumEntitlements(ownerId);
  const limit = entitlements.limits.maxAlbumPhotos;
  return {
    plan: entitlements.plan,
    limit,
    used,
    remaining: Math.max(0, limit - used),
    canAdd: used < limit,
  };
}

async function assertAlbumPhotoQuota(album, incomingCount) {
  const quota = await getAlbumQuota(album);
  if (incomingCount > quota.remaining) {
    throw ApiError.forbidden(
      `Limite de ${quota.limit} photos par album atteinte (${quota.used}/${quota.limit}). Supprimez des photos ou passez à une formule supérieure pour continuer.`,
      'PLAN_LIMIT_ALBUM_PHOTOS',
      { quota },
    );
  }
  return quota;
}

async function generateUniqueAlbumSlug(name) {
  // 16 octets aleatoires (128 bits) : lien long impossible a deviner.
  const base = slugify(name).slice(0, 30) || 'album';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = `${base}-${crypto.randomBytes(16).toString('hex')}`;
    if (!(await Album.exists({ slug }))) return slug;
  }
  return `${base}-${crypto.randomBytes(24).toString('hex')}`;
}

async function assertEventAllowed(eventId, ownerId) {
  if (!eventId) return;
  const event = await Event.findById(eventId).select('ownerId');
  if (!event) throw ApiError.badRequest('Événement introuvable.', 'EVENT_NOT_FOUND');
  if (String(event.ownerId) !== String(ownerId)) {
    throw ApiError.forbidden("Vous n'avez pas accès à cet événement.");
  }
}

function formatAlbum(album, quota = null) {
  const obj = album.toObject ? album.toObject() : { ...album };
  delete obj.accessCodeHash;
  if (Array.isArray(obj.photos)) {
    obj.photos = [...obj.photos]
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map((photo) => ({
        ...photo,
        thumbUrl: photo.thumbUrl || photo.url,
      }));
  }
  return { ...obj, quota };
}

export async function listAlbums(ownerId) {
  const [albums, entitlements] = await Promise.all([
    Album.find({ ownerId })
      .populate('eventId', 'title slug date category')
      .sort({ createdAt: -1 }),
    getAlbumEntitlements(ownerId),
  ]);
  const limit = entitlements.limits.maxAlbumPhotos;
  const plan = entitlements.plan;
  const buildQuota = (used) => ({
    plan,
    limit,
    used,
    remaining: Math.max(0, limit - used),
    canAdd: used < limit,
  });
  const maxUsed = albums.reduce((max, album) => Math.max(max, album.photos?.length || 0), 0);
  return {
    albums: albums.map((album) => formatAlbum(album, buildQuota(album.photos?.length || 0))),
    quota: buildQuota(maxUsed),
  };
}

export async function getAlbum(album) {
  await album.populate('eventId', 'title slug date category');
  return formatAlbum(album, await getAlbumQuota(album));
}

export async function createAlbum(ownerId, data) {
  await assertEventAllowed(data.eventId, ownerId);

  const isProtected = Boolean(data.isProtected);
  const accessCode = data.accessCode ? String(data.accessCode).trim() : '';
  if (isProtected && accessCode.length < 4) {
    throw ApiError.badRequest(
      "Un code d'accès d'au moins 4 caractères est requis pour un album protégé.",
      'ACCESS_CODE_REQUIRED',
    );
  }

  const slug = await generateUniqueAlbumSlug(data.name);
  const album = await Album.create({
    ownerId,
    eventId: data.eventId || null,
    slug,
    name: data.name,
    description: data.description || '',
    date: data.date || null,
    isActive: data.isActive !== false,
    isProtected,
    accessCodeHash: isProtected ? await bcrypt.hash(accessCode, 10) : null,
  });

  return getAlbum(album);
}

export async function updateAlbum(album, data) {
  const allowed = {};
  for (const key of [
    'name',
    'description',
    'date',
    'eventId',
    'isActive',
    'isProtected',
    'coverPhotoId',
  ]) {
    if (data[key] !== undefined) allowed[key] = data[key];
  }

  if (allowed.eventId !== undefined) {
    await assertEventAllowed(allowed.eventId, album.ownerId);
  }

  if (allowed.coverPhotoId) {
    if (!album.photos.id(allowed.coverPhotoId)) {
      throw ApiError.badRequest('Cette photo ne fait pas partie de l\'album.', 'INVALID_COVER');
    }
  }

  const nextProtected =
    allowed.isProtected !== undefined ? Boolean(allowed.isProtected) : album.isProtected;

  if (!nextProtected) {
    allowed.accessCodeHash = null;
  } else if (data.accessCode) {
    allowed.accessCodeHash = await bcrypt.hash(String(data.accessCode).trim(), 10);
  } else if (!album.accessCodeHash) {
    throw ApiError.badRequest(
      "Un code d'accès est requis pour protéger l'album.",
      'ACCESS_CODE_REQUIRED',
    );
  }

  const protectionChanged = nextProtected !== album.isProtected;
  allowed.isProtected = nextProtected;

  Object.assign(album, allowed);
  if (allowed.coverPhotoId || protectionChanged) await invalidateAlbumShareImage(album);
  await album.save();
  return getAlbum(album);
}

/** Detecte un fichier HEIC/HEIF par MIME, extension ou signature "ftyp". */
function isHeicFile(file) {
  const mime = String(file?.mimetype || '').toLowerCase();
  const ext = path.extname(String(file?.originalname || '')).toLowerCase();
  if (['image/heic', 'image/heif', '.heic', '.heif'].includes(mime) || ['.heic', '.heif'].includes(ext)) {
    return true;
  }
  const header = Buffer.isBuffer(file?.buffer) ? file.buffer.subarray(0, 16) : Buffer.alloc(0);
  if (header.length < 12 || header.subarray(4, 8).toString('ascii') !== 'ftyp') return false;
  return /heic|heix|mif1|hevc/.test(header.subarray(8, 16).toString('ascii'));
}


/**
 * Invalide l'image Open Graph de l'album et incremente sa version pour forcer
 * le rafraichissement des caches WhatsApp/Facebook au prochain partage.
 */
export async function invalidateAlbumShareImage(album) {
  const previousPublicId = album.share?.imagePublicId;
  const version = (Number(album.share?.version) || 0) + 1;
  album.set('share', {
    imageUrl: null,
    imagePublicId: null,
    version,
    updatedAt: null,
  });
  if (previousPublicId) await deleteImage(previousPublicId).catch(() => {});
}

/**
 * Genere et stocke l'image Open Graph de l'album (couverture choisie, sinon
 * premiere photo). Format JPEG 1200x630 < 300 Ko, sans metadonnees (donc sans
 * GPS), stockee en ligne (jamais dans le code / Vercel).
 */
export async function refreshAlbumShareImage(album) {
  const version = Math.max(1, Number(album.share?.version) || 0);
  const image = await composeAlbumOgImage(album);
  const stored = await uploadImage(image.buffer, {
    folder: `moncelebra/albums/${album._id}/share`,
    extension: 'jpg',
  });
  album.set('share', {
    imageUrl: withShareVersion(stored.url, version),
    imagePublicId: stored.publicId,
    version,
    updatedAt: new Date(),
  });
  try {
    await album.save();
  } catch (error) {
    await deleteImage(stored.publicId).catch(() => {});
    throw error;
  }
  return album;
}

export async function addPhotos(album, files) {
  if (!files?.length) {
    throw ApiError.badRequest('Aucune photo reçue.', 'NO_FILE');
  }
  // En production, les photos d'album ne peuvent pas etre ecrites sur le
  // disque ephemeral de l'hebergeur : Cloudinary est obligatoire.
  assertOnlineAlbumStorage();
  const quota = await assertAlbumPhotoQuota(album, files.length);
  const maxBytes = QUOTAS.MAX_ALBUM_FILE_SIZE_MB * 1024 * 1024;
  const startOrder = album.photos.length;
  const folder = `moncelebra/users/${album.ownerId}/albums/${album._id}`;
  const stored = [];
  const uploadedIds = [];

  try {
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      if (file.size > maxBytes) {
        throw ApiError.badRequest(
          'Chaque photo doit faire 10 Mo maximum.',
          'FILE_TOO_LARGE',
        );
      }
      let processed;
      try {
        processed = await processAlbumPhoto(file.buffer, { heic: isHeicFile(file) });
      } catch {
        throw ApiError.badRequest(
          'Impossible de lire cette image. Formats acceptés : JPG, PNG, HEIC et WebP.',
          'INVALID_IMAGE',
        );
      }
      const [image, thumb] = await Promise.all([
        uploadImage(processed.full.buffer, { folder, extension: processed.full.format }),
        uploadImage(processed.thumb.buffer, { folder, extension: processed.thumb.format }),
      ]);
      uploadedIds.push(image.publicId, thumb.publicId);
      stored.push({
        url: image.url,
        publicId: image.publicId,
        thumbUrl: thumb.url,
        thumbPublicId: thumb.publicId,
        order: startOrder + index,
        filename: String(file.originalname || '').slice(0, 200) || null,
      });
    }
  } catch (error) {
    await Promise.allSettled(uploadedIds.map((id) => deleteImage(id)));
    throw error;
  }

  album.photos.push(...stored);
  await invalidateAlbumShareImage(album);
  if (!album.coverPhotoId && stored[0]) album.coverPhotoId = stored[0]._id;
  await album.save();

  const nextQuota = await getAlbumQuota(album);
  return {
    added: stored.length,
    total: album.photos.length,
    quota: nextQuota,
    album: formatAlbum(album, nextQuota),
  };
}

export async function deletePhoto(album, photoId) {
  const photo = album.photos.id(photoId);
  if (!photo) throw ApiError.notFound('Photo introuvable.');

  await Promise.allSettled(
    [photo.publicId, photo.thumbPublicId].filter(Boolean).map((id) => deleteImage(id)),
  );

  album.photos.pull(photoId);
  album.photos.forEach((item, index) => {
    item.order = index;
  });
  if (String(album.coverPhotoId || '') === String(photoId)) {
    album.coverPhotoId = album.photos[0]?._id || null;
  }
  await invalidateAlbumShareImage(album);
  await album.save();

  const quota = await getAlbumQuota(album);
  return {
    total: album.photos.length,
    quota,
    album: formatAlbum(album, quota),
  };
}

export async function reorderPhotos(album, photoIds) {
  const current = album.photos.map((photo) => String(photo._id));
  if (
    photoIds.length !== current.length ||
    photoIds.some((id) => !current.includes(id))
  ) {
    throw ApiError.badRequest(
      'La liste des photos ne correspond pas à l\'album.',
      'INVALID_PHOTO_ORDER',
    );
  }

  photoIds.forEach((id, index) => {
    album.photos.id(id).order = index;
  });
  await album.save();
  return formatAlbum(album);
}

export async function deleteAlbum(album) {
  const publicIds = [
    ...(album.photos || []).flatMap((photo) => [photo.publicId, photo.thumbPublicId]),
    album.share?.imagePublicId,
  ].filter(Boolean);
  await Promise.allSettled(publicIds.map((id) => deleteImage(id)));
  await album.deleteOne();
}

/** Verifie l'acces public (actif + code d'acces eventuel) sans exposer le hash. */
export async function findAccessibleAlbum(slug, code = '') {
  const album = await Album.findOne({ slug }).select('+accessCodeHash');
  if (!album || !album.isActive) {
    throw ApiError.notFound("Cet album n'est pas disponible.", 'ALBUM_NOT_FOUND');
  }
  if (album.isProtected) {
    const valid = album.accessCodeHash
      ? await bcrypt.compare(String(code || ''), album.accessCodeHash)
      : false;
    if (!valid) {
      throw ApiError.forbidden('Cet album est protégé par un code.', 'ACCESS_CODE_REQUIRED');
    }
  }
  return album;
}

export async function getPublicAlbum(slug, code = '') {
  const album = await findAccessibleAlbum(slug, code);
  await Album.updateOne({ _id: album._id }, { $inc: { views: 1 } });
  const plain = formatAlbum(album);
  delete plain.ownerId;
  delete plain.accessCodeHash;
  plain.views = (plain.views || 0) + 1;
  if (album.eventId) {
    const event = await Event.findById(album.eventId).select('title slug date category');
    plain.event = event || null;
  }
  return plain;
}

/**
 * Les photos sont stockees en WebP sans metadonnees (les HEIC sont deja
 * decoding a l'import). A l'export, on fournit toujours du JPG compatible
 * avec la galerie Photos (iOS) et les galeries Android, avec une extension .jpg.
 */
async function toJpegBuffer(buffer) {
  const meta = await sharp(buffer).metadata();
  if (meta.format === 'jpeg') return buffer;
  return sharp(buffer)
    .rotate()
    .jpeg({ quality: 90, mozjpeg: true })
    .toBuffer();
}

function photoFilename(album, order) {
  const name = slugify(album.name) || 'album';
  return `${String(order + 1).padStart(3, '0')}-${name}.jpg`;
}

export async function downloadAlbumPhoto(album, photoId) {
  const photo = album.photos.id(photoId);
  if (!photo) throw ApiError.notFound('Photo introuvable.');
  const buffer = await fetchImageBytes({ url: photo.url, publicId: photo.publicId });
  return {
    buffer: await toJpegBuffer(buffer),
    filename: photoFilename(album, photo.order || 0),
    contentType: 'image/jpeg',
  };
}

async function buildAlbumZip(album, photos) {
  const ordered = [...photos].sort((a, b) => (a.order || 0) - (b.order || 0));
  const entries = [];
  for (let index = 0; index < ordered.length; index += 1) {
    const photo = ordered[index];
    // Toujours la version haute qualite (pas la miniature) pour le telechargement.
    const buffer = await fetchImageBytes({ url: photo.url, publicId: photo.publicId });
    entries.push({
      name: photoFilename(album, photo.order ?? index),
      buffer: await toJpegBuffer(buffer),
    });
  }
  return {
    buffer: buildZip(entries),
    filename: `${slugify(album.name) || 'album'}.zip`,
  };
}

export async function downloadAlbumZip(album) {
  return buildAlbumZip(album, album.photos || []);
}

/** Archive ZIP d'une selection de photos (une, plusieurs ou toutes). */
export async function downloadSelectedAlbumZip(album, photoIds) {
  const wanted = new Set((photoIds || []).map(String));
  const selected = (album.photos || []).filter((photo) => wanted.has(String(photo._id)));
  if (!selected.length) {
    throw ApiError.badRequest('Aucune photo selectionnee.', 'NO_PHOTO_SELECTED');
  }
  return buildAlbumZip(album, selected);
}
