import mongoose, { Document, Schema } from 'mongoose';

/**
 * Counters for brute-force protection. They live in the database, not in memory, because on Vercel every
 * serverless instance has its own memory: an in-memory counter lets an attacker simply get a fresh instance.
 * Rows delete themselves (TTL index on expiresAt), so nothing here piles up.
 */
export interface ILoginAttempt extends Document {
  key: string;        // e.g. "login:acct:someone@example.com" or "login:ip:203.0.113.9"
  count: number;
  lockUntil?: Date;
  expiresAt: Date;
}

const LoginAttemptSchema = new Schema<ILoginAttempt>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  lockUntil: { type: Date },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export default mongoose.model<ILoginAttempt>('LoginAttempt', LoginAttemptSchema);
