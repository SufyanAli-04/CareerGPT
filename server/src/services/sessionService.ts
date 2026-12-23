import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Request } from 'express';
import { env } from '../config/env';
import Session from '../models/Session';
import User from '../models/User';
import { clientIp } from '../middleware/rateLimit';

/**
 * Login sessions.
 *
 *  - Access token: a short-lived JWT (15 minutes) that carries the session id (`sid`). Every request checks that session
 *    is still alive, so logging out or revoking a session takes effect immediately, not when the token expires.
 *  - Refresh token: a random secret, stored hashed, single use. Each refresh returns a NEW refresh token and retires the old
 *    one. If an old one is ever replayed, the whole session is revoked (it was probably stolen).
 *  - Every login creates a brand-new session id; one is never reused or accepted from the client, so session fixation is not possible.
 */
export const ACCESS_TTL = process.env.ACCESS_TOKEN_TTL || '15m';

// How long a device stays signed in without refreshing. Admins are shortest.
const REFRESH_TTL_MS: Record<string, number> = { Admin: 8 * 3600_000, Guest: 24 * 3600_000 };
const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 3600_000;
const REUSE_GRACE_MS = 10_000; // two tabs refreshing at the very same moment must not look like theft
const MAX_SESSIONS_PER_USER = 10; // the oldest device is signed out when an 11th signs in

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

export interface Tokens {
  token: string;
  refreshToken: string;
}

const signAccess = (userId: string, family: string): string =>
  jwt.sign({ id: userId, sid: family }, env.JWT_SECRET, { algorithm: 'HS256', expiresIn: ACCESS_TTL as any });

const writeRow = async (userId: any, family: string, role: string | undefined, req?: Request): Promise<Tokens> => {
  const refreshToken = crypto.randomBytes(48).toString('base64url');
  await Session.create({
    user: userId,
    family,
    refreshHash: sha256(refreshToken),
    expiresAt: new Date(Date.now() + (REFRESH_TTL_MS[role || ''] ?? DEFAULT_REFRESH_TTL_MS)),
    userAgent: req ? String(req.headers['user-agent'] || '').slice(0, 200) : undefined,
    ip: req ? clientIp(req) : undefined,
  });
  return { token: signAccess(String(userId), family), refreshToken };
};

/** A new session (new id, new tokens) for a login, sign-up or guest start. */
export const issueSession = async (user: { _id: any; userRole?: string }, req?: Request): Promise<Tokens> => {
  const family = crypto.randomBytes(16).toString('hex');
  const tokens = await writeRow(user._id, family, user.userRole, req);
  // Keep at most MAX_SESSIONS_PER_USER devices: drop the oldest ones.
  const families = await Session.aggregate([
    { $match: { user: user._id } },
    { $group: { _id: '$family', last: { $max: '$createdAt' } } },
    { $sort: { last: 1 } },
  ]);
  const extra = families.length - MAX_SESSIONS_PER_USER;
  if (extra > 0) await Session.deleteMany({ family: { $in: families.slice(0, extra).map((f) => f._id) } });
  return tokens;
};

export type RefreshResult =
  | { ok: true; tokens: Tokens; user: any }
  | { ok: false; reason: 'invalid' | 'expired' | 'reuse' | 'revoked' };

/** Swap a refresh token for a new pair. The old refresh token stops working. */
export const rotateSession = async (refreshToken: string, req?: Request): Promise<RefreshResult> => {
  const row = await Session.findOne({ refreshHash: sha256(refreshToken) });
  if (!row) return { ok: false, reason: 'invalid' };
  if (row.expiresAt.getTime() <= Date.now()) {
    await Session.deleteMany({ family: row.family });
    return { ok: false, reason: 'expired' };
  }
  const user = await User.findById(row.user).select('-password');
  if (!user || user.suspended || (user.sessionsValidAfter && row.createdAt.getTime() < user.sessionsValidAfter.getTime())) {
    await Session.deleteMany({ family: row.family });
    return { ok: false, reason: 'revoked' };
  }

  // Claim the token. Only one request can flip usedAt from "unset" to "now".
  const claimed = await Session.findOneAndUpdate({ _id: row._id, usedAt: { $exists: false } }, { $set: { usedAt: new Date() } });
  if (!claimed) {
    const usedAt = (await Session.findById(row._id).select('usedAt').lean())?.usedAt?.getTime() ?? 0;
    if (Date.now() - usedAt > REUSE_GRACE_MS) {
      // An already-used refresh token came back after the grace window: treat the session as stolen and end it.
      await Session.deleteMany({ family: row.family });
      return { ok: false, reason: 'reuse' };
    }
  }
  return { ok: true, tokens: await writeRow(user._id, row.family, user.userRole, req), user };
};

/** Is this session id still alive? (Checked on every authenticated request.) */
export const sessionAlive = async (family: string): Promise<boolean> => !!(await Session.exists({ family }));

export const revokeByRefreshToken = async (refreshToken: string): Promise<void> => {
  const row = await Session.findOne({ refreshHash: sha256(refreshToken) }).select('family');
  if (row) await Session.deleteMany({ family: row.family });
};
export const revokeFamily = (family: string) => Session.deleteMany({ family });
export const revokeAllForUser = (userId: any) => Session.deleteMany({ user: userId });
