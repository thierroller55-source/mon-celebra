import mongoose from 'mongoose';

const albumPhotoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: null },
    // Miniature leger pour la grille ; "url" reste la version haute qualite.
    thumbUrl: { type: String, default: null },
    thumbPublicId: { type: String, default: null },
    order: { type: Number, default: 0 },
    filename: { type: String, trim: true, maxlength: 200, default: null },
  },
  { _id: true },
);

const shareSchema = new mongoose.Schema(
  {
    imageUrl: { type: String, default: null },
    imagePublicId: { type: String, default: null },
    version: { type: Number, default: 0 },
    updatedAt: { type: Date, default: null },
  },
  { _id: false },
);

const albumSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
      index: true,
    },
    slug: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    date: { type: Date, default: null },
    isActive: { type: Boolean, default: true, index: true },
    isProtected: { type: Boolean, default: false },
    accessCodeHash: { type: String, select: false, default: null },
    coverPhotoId: { type: mongoose.Schema.Types.ObjectId, default: null },
    share: { type: shareSchema, default: () => ({}) },
    photos: { type: [albumPhotoSchema], default: [] },
    views: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

albumSchema.virtual('photoCount').get(function photoCount() {
  return this.photos?.length || 0;
});

albumSchema.virtual('coverPhoto').get(function coverPhoto() {
  const photos = this.photos || [];
  if (!photos.length) return null;
  const selected = this.coverPhotoId ? photos.id(this.coverPhotoId) : null;
  if (selected) return selected;
  return [...photos].sort((a, b) => (a.order || 0) - (b.order || 0))[0] || null;
});

albumSchema.methods.toJSON = function toJSON() {
  const obj = this.toObject({ virtuals: true });
  delete obj.accessCodeHash;
  delete obj.__v;
  return obj;
};

export const Album = mongoose.model('Album', albumSchema);
