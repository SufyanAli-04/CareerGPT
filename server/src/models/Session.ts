import mongoose, { Document, Schema } from 'mongoose';

/**
 * One row per refresh token. A "family" is one login on one device: every refresh creates a new row in the same family
 * and marks the old one as used, so a stolen refresh token can be spotted the moment it is replayed.
 * Only a hash of the token is stored, never the token itself.
 */
export interface ISession extends Document {
  user: mongoose.Types.ObjectId;
  family: string;
  refreshHash: string;
  usedAt?: Date;
  expiresAt: Date;
  userAgent?: string;
  ip?: string;
  createdAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    family: { type: String, required: true, index: true },
    refreshHash: { type: String, required: true, unique: true },
    usedAt: { type: Date },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } }, // expired rows delete themselves
    userAgent: { type: String },
    ip: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export default mongoose.model<ISession>('Session', SessionSchema);
