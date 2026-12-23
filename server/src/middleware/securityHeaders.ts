import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';

/**
 * Security headers for every API response. The API only ever returns JSON, so the browser is told to treat anything it
 * receives as inert data: no scripts, no framing, no sniffing, no referrer leaks, nothing stored in shared caches.
 * (The website itself gets its own, stricter set from client/vercel.json.)
 */
export const securityHeaders = (req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); // never guess a different file type
  res.setHeader('X-Frame-Options', 'DENY'); // cannot be shown inside someone else's page
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  // Only meaningful over https, so only sent in production (Vercel serves https).
  if (env.IS_PRODUCTION) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  // Responses hold personal data (accounts, CVs, chats): browsers and proxies must not keep copies.
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
};
