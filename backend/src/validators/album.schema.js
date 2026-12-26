import { z } from 'zod';

const objectId = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Identifiant invalide.');

const INVALID_DATE = 'INVALID_DATE';

function parseOptionalDate(value) {
  if (value === undefined) return undefined;
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? INVALID_DATE : date;
}

const optionalDate = z
  .union([z.string().trim(), z.date(), z.null()])
  .optional()
  .transform(parseOptionalDate)
  .refine((value) => value !== INVALID_DATE, 'Date invalide.');

export const createAlbumSchema = z.object({
  name: z.string().trim().min(1, 'Le nom de l\'album est obligatoire.').max(140),
  description: z.string().trim().max(1000).optional(),
  date: optionalDate,
  eventId: z.union([objectId, z.literal(''), z.null()]).optional().transform((v) => v || null),
  isProtected: z.boolean().optional(),
  accessCode: z
    .string()
    .trim()
    .min(4, 'Le code d\'accès doit contenir au moins 4 caractères.')
    .max(40)
    .optional(),
});

export const updateAlbumSchema = z.object({
  name: z.string().trim().min(1).max(140).optional(),
  description: z.string().trim().max(1000).optional(),
  date: optionalDate,
  eventId: z
    .union([objectId, z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : v)),
  isActive: z.boolean().optional(),
  isProtected: z.boolean().optional(),
  accessCode: z
    .string()
    .trim()
    .min(4, 'Le code d\'accès doit contenir au moins 4 caractères.')
    .max(40)
    .optional(),
  coverPhotoId: z.union([objectId, z.null()]).optional(),
});

export const reorderPhotosSchema = z.object({
  photoIds: z
    .array(objectId)
    .min(1, 'La liste des photos est vide.')
    .max(100),
});
