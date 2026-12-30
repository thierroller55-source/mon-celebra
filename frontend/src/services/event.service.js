import { api } from './api.js';

// Les endpoints qui traitent des images/audio cote serveur (sharp, Cloudinary)
// peuvent depasser le timeout global de 20 s sur les gros fichiers.
const HEAVY_TIMEOUT = 120000;

export const eventService = {
  list: () => api.get('/events').then((r) => r.data.data.events),
  get: (id) => api.get(`/events/${id}`).then((r) => r.data.data.event),
  create: (payload) => api.post('/events', payload).then((r) => r.data.data.event),
  update: (id, payload) => api.put(`/events/${id}`, payload).then((r) => r.data.data.event),
  remove: (id) => api.delete(`/events/${id}`).then((r) => r.data),
  listTrash: () => api.get('/events/trash').then((r) => r.data.data.events),
  restore: (id) =>
    api.post(`/events/${id}/restore`).then((r) => r.data.data.event),
  permanentDelete: (id) =>
    api.delete(`/events/trash/${id}`).then((r) => r.data),
  publish: (id) =>
    api.post(`/events/${id}/publish`, undefined, { timeout: HEAVY_TIMEOUT }).then((r) => r.data.data.event),
  unpublish: (id) =>
    api.post(`/events/${id}/unpublish`, undefined, { timeout: HEAVY_TIMEOUT }).then((r) => r.data.data.event),
  refreshShare: (id) =>
    api
      .post(`/events/${id}/share/refresh`, undefined, { timeout: HEAVY_TIMEOUT })
      .then((r) => r.data.data.event),
  checkShare: (id) =>
    api
      .post(`/events/${id}/share/check`, undefined, { timeout: HEAVY_TIMEOUT })
      .then((r) => r.data.data.preview),
  addPhotos: (id, files) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('photos', file));
    return api
      .post(`/events/${id}/photos`, formData, { timeout: HEAVY_TIMEOUT })
      .then((r) => r.data.data);
  },
  removePhoto: (id, photoId) =>
    api.delete(`/events/${id}/photos/${photoId}`).then((r) => r.data.data),
  uploadMainImage: (id, file) => {
    const formData = new FormData();
    formData.append('image', file);
    return api
      .post(`/events/${id}/main-image`, formData, { timeout: HEAVY_TIMEOUT })
      .then((r) => r.data.data.event);
  },
  removeMainImage: (id) =>
    api.delete(`/events/${id}/main-image`).then((r) => r.data.data.event),
  fetchPosterBlob: (id) =>
    api.get(`/events/${id}/poster`, { responseType: 'blob' }).then((r) => r.data),
  fetchComposedPosterBlob: (id) =>
    api.get(`/events/${id}/poster/composed`, { responseType: 'blob' }).then((r) => r.data),
  uploadEventPoster: (id, file, { rightsConfirmed = true, qr = null } = {}) => {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('rightsConfirmed', rightsConfirmed ? 'true' : 'false');
    if (qr) formData.append('qr', JSON.stringify(qr));
    return api
      .post(`/events/${id}/poster`, formData, { timeout: HEAVY_TIMEOUT })
      .then((r) => r.data.data);
  },
  updatePosterSettings: (id, payload) =>
    api
      .put(`/events/${id}/poster`, payload, { timeout: HEAVY_TIMEOUT })
      .then((r) => r.data.data),
  removeEventPoster: (id) =>
    api.delete(`/events/${id}/poster`).then((r) => r.data.data.event),
  uploadMusic: (id, { file, url, filename, duration, mimeType } = {}) => {
    const formData = new FormData();
    if (file) formData.append('audio', file);
    if (url) formData.append('url', url);
    if (filename) formData.append('filename', filename);
    if (mimeType) formData.append('mimeType', mimeType);
    if (duration != null) formData.append('duration', String(duration));
    return api
      .post(`/events/${id}/music`, formData, { timeout: HEAVY_TIMEOUT })
      .then((r) => r.data.data.event);
  },
  removeMusic: (id) =>
    api.delete(`/events/${id}/music`).then((r) => r.data.data.event),
  fetchQrBlobUrl: (id) =>
    api
      .get(`/events/${id}/qrcode`, { responseType: 'blob' })
      .then((r) => URL.createObjectURL(r.data)),

  listRsvp: (id) => api.get(`/events/${id}/rsvp`).then((r) => r.data.data),
  exportRsvp: (id) =>
    api.get(`/events/${id}/rsvp/export`, { responseType: 'blob' }).then((r) => r.data),
  respondRsvp: (id, rsvpId, hostResponse) =>
    api
      .patch(`/events/${id}/rsvp/${rsvpId}/reply`, { hostResponse })
      .then((r) => r.data.data.rsvp),

  listGuestbook: (id) =>
    api.get(`/events/${id}/guestbook`).then((r) => r.data.data.messages),
  moderateGuestbook: (id, msgId, status) =>
    api.patch(`/events/${id}/guestbook/${msgId}`, { status }).then((r) => r.data.data.message),
  deleteGuestbookMessage: (id, msgId) =>
    api.delete(`/events/${id}/guestbook/${msgId}`).then((r) => r.data.data),

  duplicate: (id) => api.post(`/events/${id}/duplicate`).then((r) => r.data.data.event),
  archive: (id) => api.post(`/events/${id}/archive`).then((r) => r.data.data.event),
  unarchive: (id) => api.post(`/events/${id}/unarchive`).then((r) => r.data.data.event),
};
