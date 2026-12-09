import { z } from 'zod';
import { USER_PLAN_IDS } from '../config/plans.js';

export const reportStatusSchema = z.object({
  status: z.enum(['open', 'closed']),
});

const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]+$/, 'Slug invalide (a-z, 0-9 et tirets).')
  .max(60);

export const userPlanSchema = z.object({
  plan: z.enum(USER_PLAN_IDS),
  proUntil: z.coerce.date().nullable().optional(),
});

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: slugField,
  icon: z.string().trim().max(40).optional(),
  description: z.string().trim().max(300).optional(),
  isMvp: z.coerce.boolean().optional(),
  isActive: z.coerce.boolean().optional(),
  order: z.coerce.number().int().optional(),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

const optionalUrl = z.preprocess(
  (value) => (value === '' ? null : value),
  z.string().trim().max(500).url('URL invalide.').nullable().optional(),
);

const optionalImagePath = z.preprocess(
  (value) => (value === '' ? null : value),
  z
    .string()
    .trim()
    .max(500)
    .refine(
      (value) => /^(https?:\/\/|\/)/i.test(value),
      'Indiquez une URL complete ou un chemin commencant par /.',
    )
    .nullable()
    .optional(),
);

export const templateCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  categorySlug: slugField,
  componentKey: z.string().trim().min(1).max(80),
  thumbnail: optionalImagePath,
  canvaUrl: optionalUrl,
  layout: z.record(z.any()).optional(),
  isPremium: z.coerce.boolean().optional(),
  isActive: z.coerce.boolean().optional(),
  order: z.coerce.number().int().optional(),
});

export const templateUpdateSchema = templateCreateSchema.partial();
