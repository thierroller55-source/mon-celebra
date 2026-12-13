import mongoose from 'mongoose';
import { Template } from '../models/Template.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listTemplates = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.category) filter.categorySlug = String(req.query.category).toLowerCase();

  const templates = await Template.find(filter).sort({ categorySlug: 1, order: 1 });
  res.json({ success: true, data: { templates } });
});

export const getTemplate = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw ApiError.notFound('Modele introuvable.', 'TEMPLATE_NOT_FOUND');
  }

  const template = await Template.findOne({ _id: req.params.id, isActive: true });
  if (!template) {
    throw ApiError.notFound('Modele introuvable.', 'TEMPLATE_NOT_FOUND');
  }

  res.json({ success: true, data: { template } });
});
