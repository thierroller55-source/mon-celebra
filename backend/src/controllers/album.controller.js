import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import * as albumService from '../services/album.service.js';
import { findAccessibleAlbum } from '../services/album.service.js';
import { composeAlbumPoster } from '../services/albumPoster.service.js';

export const listAlbums = asyncHandler(async (req, res) => {
  const data = await albumService.listAlbums(req.user.id);
  res.json({ success: true, data });
});

export const getAlbum = asyncHandler(async (req, res) => {
  const album = await albumService.getAlbum(req.album);
  res.json({ success: true, data: { album } });
});

export const createAlbum = asyncHandler(async (req, res) => {
  const album = await albumService.createAlbum(req.user.id, req.body);
  res.status(201).json({ success: true, data: { album } });
});

export const updateAlbum = asyncHandler(async (req, res) => {
  const album = await albumService.updateAlbum(req.album, req.body);
  res.json({ success: true, data: { album } });
});

export const deleteAlbum = asyncHandler(async (req, res) => {
  await albumService.deleteAlbum(req.album);
  res.json({ success: true, data: { message: 'Album supprimé.' } });
});

export const uploadPhotos = asyncHandler(async (req, res) => {
  if (!req.files?.length) {
    throw ApiError.badRequest('Aucune photo reçue.', 'NO_FILE');
  }
  const result = await albumService.addPhotos(req.album, req.files);
  res.status(201).json({ success: true, data: result });
});

export const deletePhoto = asyncHandler(async (req, res) => {
  const result = await albumService.deletePhoto(req.album, req.params.photoId);
  res.json({ success: true, data: result });
});

export const reorderPhotos = asyncHandler(async (req, res) => {
  const album = await albumService.reorderPhotos(req.album, req.body.photoIds);
  res.json({ success: true, data: { album } });
});

/** Affiche verticale 1080x1920 (couverture + titre + QR + logo) a partager. */
export const getAlbumPoster = asyncHandler(async (req, res) => {
  // Le frontend peut fournir l'URL publique exacte (meme domaine que les
  // boutons de partage) ; on n'accepte qu'un chemin /album/<slug> valide.
  let targetUrl = null;
  const candidate = String(req.query.url || '').trim();
  if (candidate && candidate.length <= 500) {
    try {
      const parsed = new URL(candidate);
      if (parsed.pathname === `/album/${req.album.slug}`) targetUrl = candidate;
    } catch {
      targetUrl = null;
    }
  }
  const poster = await composeAlbumPoster(req.album, targetUrl);
  res.set('Content-Type', 'image/jpeg');
  res.set('Content-Disposition', `inline; filename="affiche-${req.album.slug}.jpg"`);
  res.set('Cache-Control', 'private, max-age=300');
  res.send(poster.buffer);
});

/* ------------------------------ Public ---------------------------------- */

export const getPublicAlbum = asyncHandler(async (req, res) => {
  const album = await albumService.getPublicAlbum(req.params.slug, req.query.code);
  res.json({ success: true, data: { album } });
});

export const downloadPublicPhoto = asyncHandler(async (req, res) => {
  const album = await findAccessibleAlbum(req.params.slug, req.query.code);
  const file = await albumService.downloadAlbumPhoto(album, req.params.photoId);
  res.set('Content-Type', file.contentType);
  res.set('Content-Disposition', `attachment; filename="${file.filename}"`);
  res.set('Cache-Control', 'private, no-store');
  res.send(file.buffer);
});

export const downloadPublicAlbumZip = asyncHandler(async (req, res) => {
  const code = req.query.code || req.body?.code || '';
  const album = await findAccessibleAlbum(req.params.slug, code);
  const photoIds = Array.isArray(req.body?.photoIds) ? req.body.photoIds : null;
  const file = photoIds
    ? await albumService.downloadSelectedAlbumZip(album, photoIds)
    : await albumService.downloadAlbumZip(album);
  res.set('Content-Type', 'application/zip');
  res.set('Content-Disposition', `attachment; filename="${file.filename}"`);
  res.set('Cache-Control', 'private, no-store');
  res.send(file.buffer);
});
