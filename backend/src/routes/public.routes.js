import { Router } from 'express';
import { verifyToken, optionalAuth } from '../middleware/auth.js';
import { publicWriteLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { uploadSingle } from '../middleware/upload.js';
import { rsvpSchema } from '../validators/rsvp.schema.js';
import { guestbookSchema } from '../validators/guestbook.schema.js';
import { reportSchema } from '../validators/report.schema.js';
import {
  getPublicEvent,
  getMyRsvp,
  createRsvp,
  createGuestbookMessage,
  createReport,
  getEventCalendar,
  trackMusicEvent,
} from '../controllers/public.controller.js';
import {
  getPublicAlbum,
  downloadPublicPhoto,
  downloadPublicAlbumZip,
} from '../controllers/album.controller.js';

const router = Router();

router.get('/albums/:slug', getPublicAlbum);
router.get('/albums/:slug/photos/:photoId/download', downloadPublicPhoto);
router.get('/albums/:slug/download', downloadPublicAlbumZip);
// Telechargement d'une selection (une / plusieurs / toutes) : POST pour passer les IDs.
router.post('/albums/:slug/download', publicWriteLimiter, downloadPublicAlbumZip);

router.get('/events/:slug', optionalAuth, getPublicEvent);
router.get('/events/:slug/calendar.ics', getEventCalendar);
router.get('/events/:slug/my-rsvp', optionalAuth, getMyRsvp);
router.post('/events/:slug/music-event', publicWriteLimiter, trackMusicEvent);
// Confirmation de presence : compte Mon Celebra obligatoire.
router.post(
  '/events/:slug/rsvp',
  publicWriteLimiter,
  verifyToken,
  validate(rsvpSchema),
  createRsvp,
);
router.post(
  '/events/:slug/guestbook',
  publicWriteLimiter,
  uploadSingle,
  validate(guestbookSchema),
  createGuestbookMessage,
);

export default router;
