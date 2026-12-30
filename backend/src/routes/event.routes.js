import { Router } from 'express';
import {
  verifyToken,
  requireRegisteredAccount,
  requireVerifiedEmail,
} from '../middleware/auth.js';
import { requireEventOwner, requireTrashedEventOwner } from '../middleware/ownership.js';
import { validate } from '../middleware/validate.js';
import { posterWriteLimiter } from '../middleware/rateLimiter.js';
import { uploadMultiple, uploadPoster, uploadAudio } from '../middleware/upload.js';
import { createEventSchema, updateEventSchema } from '../validators/event.schema.js';
import { posterImportSchema, posterSettingsSchema } from '../validators/poster.schema.js';
import { guestbookModerationSchema } from '../validators/guestbook.schema.js';
import { hostRsvpResponseSchema } from '../validators/rsvp.schema.js';
import {
  listEvents,
  listTrashedEvents,
  createEvent,
  getEvent,
  updateEvent,
  deleteEvent,
  restoreEvent,
  permanentDeleteEvent,
  publishEvent,
  unpublishEvent,
  addPhotos,
  removePhoto,
  listRsvp,
  exportRsvp,
  respondRsvp,
  listGuestbook,
  moderateGuestbook,
  deleteGuestbookMessage,
  duplicateEvent,
  archiveEvent,
  unarchiveEvent,
  uploadMainImage,
  deleteMainImage,
  getEventPoster,
  getComposedPoster,
  uploadEventPoster,
  updateEventPosterSettings,
  deleteEventPoster,
  uploadEventMusic,
  deleteEventMusic,
  refreshEventShare,
  checkEventShare,
} from '../controllers/event.controller.js';
import { getEventQr } from '../controllers/qrcode.controller.js';
import { forbidPlanFieldsOnEvent } from '../middleware/planFieldsGuard.js';

const router = Router();

router.use(verifyToken, requireRegisteredAccount, requireVerifiedEmail);

router.get('/', listEvents);
router.get('/trash', listTrashedEvents);
router.post('/', validate(createEventSchema), createEvent);

router.get('/:id', requireEventOwner, getEvent);
router.put('/:id', requireEventOwner, validate(updateEventSchema), updateEvent);
router.delete('/:id', requireEventOwner, deleteEvent);
router.post('/:id/restore', requireTrashedEventOwner, restoreEvent);
router.delete('/trash/:id', requireTrashedEventOwner, permanentDeleteEvent);

router.post('/:id/publish', requireEventOwner, publishEvent);
router.post('/:id/unpublish', requireEventOwner, unpublishEvent);
router.post('/:id/share/refresh', requireEventOwner, posterWriteLimiter, refreshEventShare);
router.post('/:id/share/check', requireEventOwner, posterWriteLimiter, checkEventShare);

router.post('/:id/photos', requireEventOwner, uploadMultiple, addPhotos);
router.delete('/:id/photos/:photoId', requireEventOwner, removePhoto);

router.post('/:id/main-image', requireEventOwner, uploadPoster, uploadMainImage);
router.delete('/:id/main-image', requireEventOwner, deleteMainImage);
router.get('/:id/poster', requireEventOwner, getEventPoster);
router.get('/:id/poster/composed', requireEventOwner, getComposedPoster);
router.post(
  '/:id/poster',
  requireEventOwner,
  posterWriteLimiter,
  uploadPoster,
  validate(posterImportSchema),
  uploadEventPoster,
);
router.put(
  '/:id/poster',
  requireEventOwner,
  posterWriteLimiter,
  validate(posterSettingsSchema),
  updateEventPosterSettings,
);
router.delete('/:id/poster', requireEventOwner, posterWriteLimiter, deleteEventPoster);

router.post('/:id/music', requireEventOwner, posterWriteLimiter, uploadAudio, uploadEventMusic);
router.delete('/:id/music', requireEventOwner, deleteEventMusic);

router.get('/:id/rsvp', requireEventOwner, listRsvp);
router.get('/:id/rsvp/export', requireEventOwner, exportRsvp);
router.patch(
  '/:id/rsvp/:rsvpId/reply',
  requireEventOwner,
  validate(hostRsvpResponseSchema),
  respondRsvp,
);

router.get('/:id/guestbook', requireEventOwner, listGuestbook);
router.patch(
  '/:id/guestbook/:msgId',
  requireEventOwner,
  validate(guestbookModerationSchema),
  moderateGuestbook,
);
router.delete('/:id/guestbook/:msgId', requireEventOwner, deleteGuestbookMessage);

router.post('/:id/duplicate', requireEventOwner, duplicateEvent);
router.post('/:id/archive', requireEventOwner, archiveEvent);
router.post('/:id/unarchive', requireEventOwner, unarchiveEvent);

router.get('/:id/qrcode', requireEventOwner, getEventQr);

export default router;
