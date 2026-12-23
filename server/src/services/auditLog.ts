import { Request } from 'express';
import AuditLog from '../models/AuditLog';
import { clientIp } from '../middleware/rateLimit';

/**
 * Records security-relevant events. Two copies of every event are kept:
 *   1. one JSON line on stdout (Vercel's logs), which still works if the database is down;
 *   2. a row in the `auditlogs` collection, which the admin API can search.
 * Writing an audit entry can never break the request it describes: failures are logged and swallowed.
 * It is awaited (with a short timeout) because serverless functions can be frozen the moment a response is sent.
 */
export type AuditEvent =
  | 'auth.register' | 'auth.login' | 'auth.guest_start'
  | 'auth.password_change' | 'auth.password_reset_request' | 'auth.password_reset'
  | 'session.logout' | 'session.logout_all' | 'session.refresh_reuse'
  | 'authz.admin_denied'
  | 'admin.user_suspend' | 'admin.user_unsuspend' | 'admin.user_delete'
  | 'admin.job_create' | 'admin.job_update' | 'admin.job_delete'
  | 'admin.booking_approve' | 'admin.booking_complete' | 'admin.booking_cancel'
  | 'billing.checkout_started' | 'billing.plan_changed';

interface AuditOptions {
  actor?: { _id?: any; userRole?: string } | null;
  email?: string;
  target?: string;
  outcome?: 'success' | 'failure' | 'blocked' | 'denied';
  meta?: Record<string, unknown>;
}

const SECRET_KEY = /pass|token|secret|key|authorization|cookie|hash|cv|resume|text/i;

/** Keeps only short, plain values and drops anything whose name looks like a secret. */
const cleanMeta = (meta?: Record<string, unknown>): Record<string, unknown> | undefined => {
  if (!meta) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SECRET_KEY.test(k)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 200);
    else if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
};

export const audit = async (req: Request | null, event: AuditEvent, opts: AuditOptions = {}): Promise<void> => {
  try {
    const entry = {
      at: new Date(),
      event,
      outcome: opts.outcome || 'success',
      actor: opts.actor?._id,
      actorRole: opts.actor?.userRole,
      email: opts.email ? String(opts.email).slice(0, 120) : undefined,
      target: opts.target ? String(opts.target).slice(0, 80) : undefined,
      ip: req ? clientIp(req) : undefined,
      userAgent: req ? String(req.headers['user-agent'] || '').slice(0, 200) || undefined : undefined,
      meta: cleanMeta(opts.meta),
    };
    console.log(JSON.stringify({ audit: true, ...entry, actor: entry.actor ? String(entry.actor) : undefined }));
    await Promise.race([AuditLog.create(entry), new Promise((_, rej) => setTimeout(() => rej(new Error('timed out')), 1500))]);
  } catch (e: any) {
    console.error('Audit log write failed:', e?.message);
  }
};
