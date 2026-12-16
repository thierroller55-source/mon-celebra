import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES, LANGUAGES } from '../config/constants.js';
import { USER_PLANS, USER_PLAN_IDS } from '../config/plans.js';
import { imageSchema } from './shared.js';

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    pendingEmail: { type: String, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, trim: true, maxlength: 30 },
    phoneDigits: { type: String, index: true },
    googleId: { type: String, unique: true, sparse: true, index: true },
    appleId: { type: String, unique: true, sparse: true, index: true },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.USER },
    plan: { type: String, enum: USER_PLAN_IDS, default: USER_PLANS.FREE, index: true },
    proUntil: { type: Date, default: null },
    language: { type: String, enum: LANGUAGES, default: 'fr' },
    avatar: { type: imageSchema, default: undefined },
    isActive: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: false },
    isGuest: { type: Boolean, default: false, index: true },
    resetTokenHash: { type: String, select: false },
    resetTokenExpiresAt: { type: Date, select: false },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    emailVerificationSentAt: { type: Date, select: false },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

userSchema.virtual('fullName').get(function fullName() {
  return `${this.firstName} ${this.lastName}`.trim();
});

userSchema.pre('validate', function setPhoneDigits(next) {
  this.phoneDigits = this.phone ? String(this.phone).replace(/\D/g, '') : undefined;
  next();
});

userSchema.statics.hashPassword = function hashPassword(password) {
  return bcrypt.hash(password, 12);
};

userSchema.methods.comparePassword = function comparePassword(password) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.toJSON = function toJSON() {
  const obj = this.toObject({ virtuals: true });
  delete obj.passwordHash;
  delete obj.googleId;
  delete obj.appleId;
  delete obj.resetTokenHash;
  delete obj.resetTokenExpiresAt;
  delete obj.emailVerificationTokenHash;
  delete obj.emailVerificationExpiresAt;
  delete obj.__v;
  return obj;
};

export const User = mongoose.model('User', userSchema);
