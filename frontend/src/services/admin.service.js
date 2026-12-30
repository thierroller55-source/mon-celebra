import { api } from './api.js';

export const adminService = {
  stats: () => api.get('/admin/stats').then((r) => r.data.data.stats),

  users: (params) => api.get('/admin/users', { params }).then((r) => r.data.data),
  blockUser: (id) => api.patch(`/admin/users/${id}/block`).then((r) => r.data.data.user),
  unblockUser: (id) => api.patch(`/admin/users/${id}/unblock`).then((r) => r.data.data.user),
  updateUserPlan: (id, payload) =>
    api.patch(`/admin/users/${id}/plan`, payload).then((r) => r.data.data.user),
  deleteUser: (id) => api.delete(`/admin/users/${id}`).then((r) => r.data.data),

  events: (params) => api.get('/admin/events', { params }).then((r) => r.data.data),
  deleteEvent: (id, { permanent = false } = {}) =>
    api
      .delete(`/admin/events/${id}`, { params: permanent ? { permanent: 'true' } : {} })
      .then((r) => r.data.data),

  albums: (params) => api.get('/admin/albums', { params }).then((r) => r.data.data),
  setAlbumActive: (id, isActive) =>
    api.patch(`/admin/albums/${id}`, { isActive }).then((r) => r.data.data.album),
  deleteAlbum: (id) => api.delete(`/admin/albums/${id}`).then((r) => r.data.data),

  reports: (params) => api.get('/admin/reports', { params }).then((r) => r.data.data),
  updateReport: (id, status) =>
    api.patch(`/admin/reports/${id}`, { status }).then((r) => r.data.data.report),

  categories: () => api.get('/admin/categories').then((r) => r.data.data.categories),
  createCategory: (payload) =>
    api.post('/admin/categories', payload).then((r) => r.data.data.category),
  updateCategory: (id, payload) =>
    api.put(`/admin/categories/${id}`, payload).then((r) => r.data.data.category),
  deleteCategory: (id) => api.delete(`/admin/categories/${id}`).then((r) => r.data.data),

  templates: (params) => api.get('/admin/templates', { params }).then((r) => r.data.data.templates),
  createTemplate: (payload) =>
    api.post('/admin/templates', payload).then((r) => r.data.data.template),
  updateTemplate: (id, payload) =>
    api.put(`/admin/templates/${id}`, payload).then((r) => r.data.data.template),
  deleteTemplate: (id) => api.delete(`/admin/templates/${id}`).then((r) => r.data.data),

  plansRequests: (params) => api.get('/admin/plans/requests', { params }).then((r) => r.data.data.requests),
  getPlanRequest: (id) => api.get(`/admin/plans/requests/${id}`).then((r) => r.data.data.request),
  decidePlanRequest: (id, payload) => api.patch(`/admin/plans/requests/${id}`, payload).then((r) => r.data.data),
  activatePlan: (payload) => api.post('/admin/plans/activate', payload).then((r) => r.data.data),
  deactivatePlan: (payload) => api.post('/admin/plans/deactivate', payload).then((r) => r.data.data),
  planAudits: (params) => api.get('/admin/plans/audits', { params }).then((r) => r.data.data.audits),
};
