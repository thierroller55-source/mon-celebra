import { Router } from 'express';
import {
  verifyToken,
  requireRegisteredAccount,
  requireVerifiedEmail,
} from '../middleware/auth.js';
import { requireAlbumOwner } from '../middleware/ownership.js';
import { validate } from '../middleware/validate.js';
import { posterWriteLimiter } from '../middleware/rateLimiter.js';
import { uploadAlbumPhotos } from '../middleware/upload.js';
import {
  createAlbumSchema,
  updateAlbumSchema,
  reorderPhotosSchema,
} from '../validators/album.schema.js';
import {
  listAlbums,
  getAlbum,
  createAlbum,
  updateAlbum,
  deleteAlbum,
  uploadPhotos,
  deletePhoto,
  reorderPhotos,
  getAlbumPoster,
} from '../controllers/album.controller.js';

const router = Router();

router.use(verifyToken, requireRegisteredAccount, requireVerifiedEmail);

router.get('/', listAlbums);
router.post('/', validate(createAlbumSchema), createAlbum);

router.get('/:id', requireAlbumOwner, getAlbum);
router.get('/:id/poster', requireAlbumOwner, getAlbumPoster);
router.patch('/:id', requireAlbumOwner, validate(updateAlbumSchema), updateAlbum);
router.delete('/:id', requireAlbumOwner, deleteAlbum);

router.post(
  '/:id/photos',
  requireAlbumOwner,
  posterWriteLimiter,
  uploadAlbumPhotos,
  uploadPhotos,
);
router.put(
  '/:id/photos/reorder',
  requireAlbumOwner,
  validate(reorderPhotosSchema),
  reorderPhotos,
);
router.delete('/:id/photos/:photoId', requireAlbumOwner, deletePhoto);

export default router;
