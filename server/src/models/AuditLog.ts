import mongoose, { Document, Schema } from 'mongoose';

/**
 * Security audit trail: who did what, from where, and whether it worked. Append-only from the app's point of view
 * (nothing in the code updates or deletes these rows). Old entries delete themselves after 180 days.
 * Never holds passwords, tokens, keys or CV text.
 */
export interface IAuditLog extends Document {
  at: Date;
  event: string;
  outcome: 'success' | 'failure' | 'blocked' | 'denied';
  actor?: mongoose.Types.ObjectId;
  actorRole?: string;
  email?: string;
  target?: string;
  ip?: string;
  userAgent?: string;
  meta?: Record<string, unknown>;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    at: { type: Date, default: Date.now, index: { expireAfterSeconds: 180 * 24 * 3600 } },
    event: { type: String, required: true },
    outcome: { type: String, enum: ['success', 'failure', 'blocked', 'denied'], default: 'success' },
    actor: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String },
    email: { type: String },
    target: { type: String },
    ip: { type: String },
    userAgent: { type: String },
    meta: { type: Schema.Types.Mixed },
  },
  { versionKey: false }
);
AuditLogSchema.index({ event: 1, at: -1 });
AuditLogSchema.index({ outcome: 1, at: -1 });

export default mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
