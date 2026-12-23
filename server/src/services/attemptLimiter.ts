import LoginAttempt from '../models/LoginAttempt';

/** Seconds left on a lock for this key, or 0 if it is not locked. */
export const lockedFor = async (key: string): Promise<number> => {
  const doc = await LoginAttempt.findOne({ key }).select('lockUntil').lean();
  if (!doc?.lockUntil) return 0;
  const left = doc.lockUntil.getTime() - Date.now();
  return left > 0 ? Math.ceil(left / 1000) : 0;
};

/**
 * Count one failed attempt. After `max` failures inside `windowMs` the key is locked for `lockMs`.
 * Returns true when this failure caused (or happened during) a lock.
 */
export const recordFailure = async (key: string, opts: { max: number; windowMs: number; lockMs: number }): Promise<boolean> => {
  const now = Date.now();
  const doc = await LoginAttempt.findOne({ key }).lean();
  const live = doc && doc.expiresAt.getTime() > now && !(doc.lockUntil && doc.lockUntil.getTime() <= now);
  const count = (live ? doc!.count : 0) + 1;
  const lock = count >= opts.max;
  const lockUntil = lock ? new Date(now + opts.lockMs) : undefined;
  await LoginAttempt.updateOne(
    { key },
    {
      $set: { count, expiresAt: new Date(now + (lock ? opts.lockMs : opts.windowMs)), ...(lockUntil ? { lockUntil } : {}) },
      ...(lock ? {} : { $unset: { lockUntil: '' } }),
    },
    { upsert: true }
  );
  return lock;
};

/** A successful sign-in clears the failures for that account. */
export const clearFailures = async (key: string): Promise<void> => {
  await LoginAttempt.deleteOne({ key });
};

/**
 * Count every request (not just failures) and refuse once `max` is reached inside the window.
 * Returns the seconds to wait, or 0 if the request is allowed. Used for sign-up.
 */
export const countHit = async (key: string, opts: { max: number; windowMs: number }): Promise<number> => {
  const now = Date.now();
  const doc = await LoginAttempt.findOne({ key }).lean();
  if (!doc || doc.expiresAt.getTime() <= now) {
    await LoginAttempt.updateOne({ key }, { $set: { count: 1, expiresAt: new Date(now + opts.windowMs) }, $unset: { lockUntil: '' } }, { upsert: true });
    return 0;
  }
  if (doc.count >= opts.max) return Math.max(1, Math.ceil((doc.expiresAt.getTime() - now) / 1000));
  await LoginAttempt.updateOne({ key }, { $inc: { count: 1 } });
  return 0;
};
