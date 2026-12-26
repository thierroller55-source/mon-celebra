import crypto from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

import { Album } from '../models/Album.js';
import { Event } from '../models/Event.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { slugify } from '../utils/slugify.js';
import { logger } from '../utils/logger.js';
import { EVENT_STATUS } from '../config/constants.js';
import { DAY_MS, PLAN_CATALOG, PLAN_IDS, getEntitlements } from '../config/plans.js';
import { countActiveEventPasses } from './plan.service.js';
import { processImage } from './image.service.js';
import { uploadImage, deleteImage, fetchImageBytes } from './storage.service.js';
import { buildZip } from './zip.service.js';

const ACTIVE_EVENT_STATUSES = [
  EVENT_STATUS.DRAFT,
  EVENT_STATUS.PUBLISHED,
  EVENT_STATUS.UNPUBLISHED,
];

/**
 * Determines the effective album photo quota for an account (server-side,
 * non-bypassable): the best entitlement among the account plan and any active
 * Event Pass / legacy premium event owned by this user.
 * Total album photos across ALL albums of the owner are checked against it.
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

export async function countOwnerAlbumPhotos(ownerId) {
  const [row] = await Album.aggregate([
    { $match: { ownerId: new mongoose.Types.ObjectId(String(ownerId)) } },
    { $project: { count: { $size: '$photos' } } },
    { $group: { _id: null, total: { $sum: '$count' } } },
  ]);
  return row?.total || 0;
}

export async function getAlbumQuota(ownerId) {
  const [entitlements, used] = await Promise.all([
    getAlbumEntitlements(ownerId),
    countOwnerAlbumPhotos(ownerId),
  ]);
  const limit = entitlements.limits.maxAlbumPhotos;
  return {
    plan: entitlements.plan,
    limit,
    used,
    remaining: Math.max(0, limit - used),
    canAdd: used < limit,
  };
}

async function assertAlbumPhotoQuota(ownerId, incomingCount) {
  const quota = await getAlbumQuota(ownerId);
  if (incomingCount > quota.remaining) {
    throw ApiError.forbidden(
      `Limite de ${quota.limit} photos d'album atteinte (${quota.used} utilisées). Supprimez des photos ou passez à une formule supérieure pour continuer.`,
      'PLAN_LIMIT_ALBUM_PHOTOS',
      { quota },
    );
  }
  return quota;
}

async function generateUniqueAlbumSlug(name) {
  const base = slugify(name).slice(0, 40) || 'album';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = `${base}-${crypto.randomBytes(4).toString('hex')}`;
    if (!(await Album.exists({ slug }))) return slug;
  }
  return `${base}-${crypto.randomBytes(8).toString('hex')}`;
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
    obj.photos = [...obj.photos].sort((a, b) => (a.order || 0) - (b.order || 0));
  }
  return { ...obj, quota };
}

export async function listAlbums(ownerId) {
  const [albums, quota] = await Promise.all([
    Album.find({ ownerId })
      .populate('eventId', 'title slug date category')
      .sort({ createdAt: -1 }),
    getAlbumQuota(ownerId),
  ]);
  return { albums: albums.map((album) => formatAlbum(album)), quota };
}

export async function getAlbum(album) {
  await album.populate('eventId', 'title slug date category');
  return formatAlbum(album, await getAlbumQuota(album.ownerId));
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

  allowed.isProtected = nextProtected;

  Object.assign(album, allowed);
  await album.save();
  return getAlbum(album);
}

export async function addPhotos(album, files) {
  if (!files?.length) {
    throw ApiError.badRequest('Aucune photo reçue.', 'NO_FILE');
  }
  const quota = await assertAlbumPhotoQuota(album.ownerId, files.length);
  const startOrder = album.photos.length;
  const folder = `moncelebra/users/${album.ownerId}/albums/${album._id}`;
  const stored = [];

  try {
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const processed = await processImage(file.buffer);
      const image = await uploadImage(processed.buffer, {
        folder,
        extension: processed.format,
      });
      stored.push({
        url: image.url,
        publicId: image.publicId,
        order: startOrder + index,
        filename: String(file.originalname || '').slice(0, 200) || null,
      });
    }
  } catch (error) {
    await Promise.allSettled(stored.map((photo) => deleteImage(photo.publicId)));
    throw error;
  }

  album.photos.push(...stored);
  if (!album.coverPhotoId && stored[0]) album.coverPhotoId = stored[0]._id;
  await album.save();

  return {
    added: stored.length,
    total: album.photos.length,
    quota: await getAlbumQuota(album.ownerId),
    album: formatAlbum(album),
  };
}

export async function deletePhoto(album, photoId) {
  const photo = album.photos.id(photoId);
  if (!photo) throw ApiError.notFound('Photo introuvable.');

  if (photo.publicId) {
    await deleteImage(photo.publicId).catch(() => {});
  }

  album.photos.pull(photoId);
  album.photos.forEach((item, index) => {
    item.order = index;
  });
  if (String(album.coverPhotoId || '') === String(photoId)) {
    album.coverPhotoId = album.photos[0]?._id || null;
  }
  await album.save();

  return {
    total: album.photos.length,
    quota: await getAlbumQuota(album.ownerId),
    album: formatAlbum(album),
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
  const publicIds = (album.photos || []).map((photo) => photo.publicId).filter(Boolean);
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

function photoExtension(photo) {
  const source = String(photo?.publicId || photo?.url || '');
  const match = source.match(/\.(webp|jpe?g|png)(?:\?|$)/i);
  return match ? match[1].toLowerCase() : 'webp';
}

export async function downloadAlbumPhoto(album, photoId) {
  const photo = album.photos.id(photoId);
  if (!photo) throw ApiError.notFound('Photo introuvable.');
  const buffer = await fetchImageBytes({ url: photo.url, publicId: photo.publicId });
  const ext = photoExtension(photo);
  return {
    buffer,
    filename: `${slugify(album.name) || 'album'}-${(photo.order || 0) + 1}.${ext === 'jpeg' ? 'jpg' : ext}`,
    contentType: ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp',
  };
}

export async function downloadAlbumZip(album) {
  const ordered = [...album.photos].sort((a, b) => (a.order || 0) - (b.order || 0));
  const entries = [];
  for (let index = 0; index < ordered.length; index += 1) {
    const photo = ordered[index];
    const buffer = await fetchImageBytes({ url: photo.url, publicId: photo.publicId });
    const ext = photoExtension(photo);
    entries.push({
      name: `${String(index + 1).padStart(3, '0')}-${slugify(album.name) || 'album'}.${ext === 'jpeg' ? 'jpg' : ext}`,
      buffer,
    });
  }
  return {
    buffer: buildZip(entries),
    filename: `${slugify(album.name) || 'album'}.zip`,
  };
}
