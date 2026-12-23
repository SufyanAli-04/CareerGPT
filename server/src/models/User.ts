import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcryptjs';
import { normalizePlan } from '../config/plans';
import { decryptField, encryptField } from '../utils/fieldCrypto';

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  avatar?: string;
  currentRole?: string;
  targetRole?: string;
  experienceLevel?: string;
  guestExpiresAt?: Date;
  lastLoginAt?: Date;
  // Set when the account owner changes their password inside the app. Admin sign-in then checks this stored password.
  passwordChangedAt?: Date;
  // Tokens issued before this moment are rejected (used by change password and sign out everywhere).
  sessionsValidAfter?: Date;
  goals?: string[];
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  phoneNumber?: string;
  userRole?: string;
  country?: string;
  city?: string;
  postalCode?: string;
  language?: string;
  theme?: string;
  plan?: string;
  suspended?: boolean;
  onboardingCompleted?: boolean;
  planStartedAt?: Date;
  planRenewsAt?: Date;
  planInterval?: 'monthly' | 'quarterly';
  planCancelAtPeriodEnd?: boolean;
  paymentFailedAt?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpires?: Date;
  passwordResetRequestedAt?: Date;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  usage?: {
    periodStart?: Date;
    resumeAnalyses?: number;
    jobMatches?: number;
    chatMessages?: number;
    interviewSessions?: number;
  };
  createdAt: Date;
  matchPassword(enteredPassword: string): Promise<boolean>;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, minlength: 6 },
    avatar: { type: String, default: '' },
    currentRole: { type: String, default: '' },
    targetRole: { type: String, default: '' },
    experienceLevel: { type: String, default: '' },
    // Set only on throwaway guest accounts; they and their data are removed once this passes.
    guestExpiresAt: { type: Date },
    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date },
    sessionsValidAfter: { type: Date },
    goals: { type: [String], default: [] },
    firstName: { type: String, default: '' },
    lastName: { type: String, default: '' },
    // Personal details are stored encrypted (see utils/fieldCrypto.ts) and decrypted when read through the model.
    dateOfBirth: { type: String, default: '', set: encryptField, get: decryptField },
    phoneNumber: { type: String, default: '', set: encryptField, get: decryptField },
    userRole: { type: String, default: 'User' },
    country: { type: String, default: '' },
    city: { type: String, default: '' },
    postalCode: { type: String, default: '', set: encryptField, get: decryptField },
    language: { type: String, default: 'English' },
    theme: { type: String, default: 'Dark' },
    // Stored as 'free' | 'pro' | 'premium'. Legacy values from older accounts are mapped on read.
    plan: { type: String, default: 'free', get: (v: string) => normalizePlan(v) },
    suspended: { type: Boolean, default: false },
    // undefined for accounts created before onboarding existed (treated as completed).
    onboardingCompleted: { type: Boolean },
    planStartedAt: { type: Date },
    planRenewsAt: { type: Date },
    // How the current paid plan is billed: every month, or once per 3 months (Pro only).
    planInterval: { type: String, enum: ['monthly', 'quarterly'] },
    planCancelAtPeriodEnd: { type: Boolean, default: false },
    paymentFailedAt: { type: Date },
    // Only a SHA-256 hash of the reset token is stored, never the token itself. Cleared on use.
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    passwordResetRequestedAt: { type: Date, select: false },
    stripeCustomerId: { type: String },
    stripeSubscriptionId: { type: String },
    usage: {
      periodStart: { type: Date },
      resumeAnalyses: { type: Number, default: 0 },
      jobMatches: { type: Number, default: 0 },
      chatMessages: { type: Number, default: 0 },
      interviewSessions: { type: Number, default: 0 },
    },
  },
  { timestamps: true, toJSON: { getters: true }, toObject: { getters: true } }
);

// Hash password before save
UserSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password as string, salt);
});

// Match password method
UserSchema.methods.matchPassword = async function (enteredPassword: string): Promise<boolean> {
  return bcrypt.compare(enteredPassword, this.password);
};

export default mongoose.model<IUser>('User', UserSchema);
