import { Request, Response, NextFunction } from 'express';

/**
 * Small in-memory rate limiter (per IP). On serverless each warm instance keeps its own counters, so this is a
 * best-effort brake; the per-account cooldown stored in the database is what actually bounds email sending.
 */
export const rateLimit = (opts: { windowMs: number; max: number; message: string }) => {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    const key = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
    const cur = hits.get(key);
    if (!cur || cur.reset < now) {
      hits.set(key, { count: 1, reset: now + opts.windowMs });
      return next();
    }
    cur.count += 1;
    if (cur.count > opts.max) {
      res.setHeader('Retry-After', String(Math.ceil((cur.reset - now) / 1000)));
      res.status(429).json({ message: opts.message });
      return;
    }
    next();
  };
};
