import { api } from './api.js';

export const templateService = {
  list: (category) =>
    api
      .get('/templates', { params: category ? { category } : {} })
      .then((r) => r.data.data.templates),
  getById: (id) =>
    api.get(`/templates/${id}`).then((r) => r.data.data.template),
};
