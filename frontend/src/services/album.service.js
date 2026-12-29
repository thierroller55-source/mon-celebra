import { api } from './api.js';
import { SITE_URL } from '../lib/shareSite.js';

/** URL publique officielle d'un album (same-origin, jamais localhost en prod). */
export function publicAlbumUrl(slug, code = '') {
  const base = `${SITE_URL}/album/${encodeURIComponent(slug)}`;
  return code ? `${base}?code=${encodeURIComponent(code)}` : base;
}

// Telechargements via le proxy same-origin /api (fonctionne en local comme en prod).
export function albumDownloadUrl(slug, code = '') {
  const base = `/api/public/albums/${encodeURIComponent(slug)}/download`;
  return code ? `${base}?code=${encodeURIComponent(code)}` : base;
}

export function albumPhotoDownloadUrl(slug, photoId, code = '') {
  const base = `/api/public/albums/${encodeURIComponent(slug)}/photos/${encodeURIComponent(photoId)}/download`;
  return code ? `${base}?code=${encodeURIComponent(code)}` : base;
}

function filenameFromDisposition(header, fallback) {
  const match = /filename="?([^";]+)"?/i.exec(header || '');
  return match?.[1] || fallback;
}

export const albumService = {
  list: () => api.get('/albums').then((r) => r.data.data),
  get: (id) => api.get(`/albums/${id}`).then((r) => r.data.data.album),
  create: (payload) => api.post('/albums', payload).then((r) => r.data.data.album),
  update: (id, payload) =>
    api.patch(`/albums/${id}`, payload).then((r) => r.data.data.album),
  remove: (id) => api.delete(`/albums/${id}`).then((r) => r.data.data),
  addPhotos: (id, files, onProgress) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('photos', file));
    return api
      .post(`/albums/${id}/photos`, formData, {
        onUploadProgress: (event) => {
          if (onProgress && event.total) {
            onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
          }
        },
      })
      .then((r) => r.data.data);
  },
  removePhoto: (id, photoId) =>
    api.delete(`/albums/${id}/photos/${photoId}`).then((r) => r.data.data),
  reorderPhotos: (id, photoIds) =>
    api.put(`/albums/${id}/photos/reorder`, { photoIds }).then((r) => r.data.data.album),
  getPublic: (slug, code = '') =>
    api
      .get(`/public/albums/${encodeURIComponent(slug)}`, {
        params: code ? { code } : {},
      })
      .then((r) => r.data.data.album),
  downloadPublicZip: async (slug, photoIds = [], code = '') => {
    const res = await api.post(
      `/public/albums/${encodeURIComponent(slug)}/download`,
      { photoIds, code: code || undefined },
      { responseType: 'blob' },
    );
    return {
      blob: res.data,
      filename: filenameFromDisposition(res.headers?.['content-disposition'], 'album.zip'),
    };
  },
};
