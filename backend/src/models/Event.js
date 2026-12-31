import mongoose from 'mongoose';
import {
  EVENT_STATUS,
  EVENT_VISIBILITY,
  DEFAULT_DESIGN,
  LANGUAGES,
} from '../config/constants.js';
import { EVENT_PLANS, EVENT_PLAN_IDS } from '../config/plans.js';
import { POSTER_MODES, QR_POSITIONS } from '../config/poster.js';
import {
  imageSchema,
  locationSchema,
  programItemSchema,
  syncGeo,
} from './shared.js';

const galleryItemSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: null },
    order: { type: Number, default: 0 },
    caption: { type: String, trim: true, maxlength: 200 },
  },
  { _id: true },
);

const designSchema = new mongoose.Schema(
  {
    primaryColor: { type: String, default: DEFAULT_DESIGN.primaryColor },
    secondaryColor: { type: String, default: DEFAULT_DESIGN.secondaryColor },
    fontHeading: { type: String, default: DEFAULT_DESIGN.fontHeading },
    fontBody: { type: String, default: DEFAULT_DESIGN.fontBody },
    background: { type: String, default: DEFAULT_DESIGN.background },
    coverImage: { type: imageSchema, default: undefined },
    customTexts: {
      headline: { type: String, trim: true, maxlength: 160 },
      subtitle: { type: String, trim: true, maxlength: 160 },
    },
  },
  { _id: false },
);

const musicSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: null },
    provider: {
      type: String,
      enum: ['local', 'cloudinary', 'external', 'youtube'],
      default: 'external',
    },
    filename: { type: String, trim: true, maxlength: 200 },
    mimeType: { type: String, trim: true, maxlength: 100 },
    duration: { type: Number, default: null, min: 0 },
    available: { type: Boolean, default: true },
    updatedAt: { type: Date, default: null },
  },
  { _id: false },
);

const shareSchema = new mongoose.Schema(
  {
    imageUrl: { type: String, default: null },
    imagePublicId: { type: String, default: null },
    version: { type: Number, default: 0, min: 0 },
    updatedAt: { type: Date, default: null },
  },
  { _id: false },
);

const settingsSchema = new mongoose.Schema(
  {
    rsvpEnabled: { type: Boolean, default: true },
    guestbookEnabled: { type: Boolean, default: true },
    guestbookModeration: { type: Boolean, default: true },
    countdownEnabled: { type: Boolean, default: true },
    musicUrl: { type: String, default: null },
    music: { type: musicSchema, default: undefined },
  },
  { _id: false },
);

const statsSchema = new mongoose.Schema(
  {
    views: { type: Number, default: 0 },
    rsvpYes: { type: Number, default: 0 },
    rsvpNo: { type: Number, default: 0 },
    rsvpMaybe: { type: Number, default: 0 },
  },
  { _id: false },
);

const posterQrSchema = new mongoose.Schema(
  {
    x: { type: Number, min: 0, max: 1, default: null },
    y: { type: Number, min: 0, max: 1, default: null },
    size: { type: Number, min: 0.15, max: 1, default: 0.2 },
    position: { type: String, enum: QR_POSITIONS, default: 'bottom-right' },
    captionVisible: { type: Boolean, default: true },
  },
  { _id: false },
);

const posterSchema = new mongoose.Schema(
  {
    mode: { type: String, enum: POSTER_MODES, default: 'upload' },
    sourceUrl: { type: String, default: null },
    sourcePublicId: { type: String, default: null },
    composedUrl: { type: String, default: null },
    composedPublicId: { type: String, default: null },
    qr: { type: posterQrSchema, default: () => ({}) },
    templateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Template',
      default: null,
    },
    updatedAt: { type: Date, default: null },
  },
  { _id: false },
);

const eventSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    plan: {
      type: String,
      enum: EVENT_PLAN_IDS,
      default: EVENT_PLANS.FREE,
      index: true,
    },
    premiumUntil: { type: Date, default: null },
    legacy: { type: Boolean, default: false, index: true },
    language: {
      type: String,
      enum: LANGUAGES,
      default: 'fr',
    },
    category: { type: String, required: true, lowercase: true, trim: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    tagline: { type: String, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 5000 },

    date: { type: Date },
    startTime: { type: String, trim: true },
    endTime: { type: String, trim: true },
    timezone: { type: String, default: 'Africa/Dakar' },

    location: { type: locationSchema, default: undefined },
    locations: { type: [locationSchema], default: [] },

    mainImage: { type: imageSchema, default: undefined },
    poster: { type: posterSchema, default: undefined },
    share: { type: shareSchema, default: () => ({ version: 0 }) },
    gallery: { type: [galleryItemSchema], default: [] },

    templateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Template',
      default: null,
    },
    design: { type: designSchema, default: () => ({}) },

    program: { type: [programItemSchema], default: [] },

    // Donnees specifiques a la categorie (voir ARCHITECTURE.md 5.5)
    details: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },

    visibility: {
      type: String,
      enum: Object.values(EVENT_VISIBILITY),
      default: EVENT_VISIBILITY.PUBLIC,
      index: true,
    },
    accessCodeHash: { type: String, default: null, select: false },

    status: {
      type: String,
      enum: Object.values(EVENT_STATUS),
      default: EVENT_STATUS.DRAFT,
      index: true,
    },
    publishedAt: { type: Date, default: null },

    // Corbeille : suppression logique pendant 30 jours avant purge definitive.
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },

    settings: { type: settingsSchema, default: () => ({}) },
    stats: { type: statsSchema, default: () => ({}) },
  },
  { timestamps: true },
);

eventSchema.index({ 'location.geo': '2dsphere' });

eventSchema.pre('validate', function syncLocations(next) {
  syncGeo(this.location);
  this.locations?.forEach((loc) => syncGeo(loc));
  next();
});

eventSchema.virtual('isPubliclyVisible').get(function isPubliclyVisible() {
  return this.status === EVENT_STATUS.PUBLISHED;
});

export const Event = mongoose.model('Event', eventSchema);
