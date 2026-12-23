import { NextFunction, Request, Response } from 'express';

/**
 * Small input checks shared by the controllers. Every value that comes from a request is untrusted: it may be
 * an object, an array, a number, or a huge string, whatever the frontend normally sends.
 */

/** A trimmed string with a length limit, or undefined if the value is not text (or is too long). */
export const text = (v: unknown, max: number, min = 0): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t.length >= min && t.length <= max ? t : undefined;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** A lower-cased, valid-looking email of at most 254 characters, or undefined. */
export const email = (v: unknown): string | undefined => {
  const t = text(v, 254, 3)?.toLowerCase();
  return t && EMAIL.test(t) ? t : undefined;
};

/** One of the allowed words, or undefined. */
export const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : undefined;

/** An integer inside [min, max], or undefined. Accepts numbers and numeric strings. */
export const int = (v: unknown, min: number, max: number): number | undefined => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};

/** A list of short strings (trimmed, empty ones dropped), or undefined if the value is not a list. */
export const stringList = (v: unknown, maxItems: number, maxLen: number): string[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  return v
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.trim())
    .filter((x) => x.length > 0 && x.length <= maxLen)
    .slice(0, maxItems);
};

export const isObjectId = (v: unknown): v is string => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);

/**
 * router.param('id', rejectBadId): a malformed id gets a clean 404 instead of a database cast error that
 * would surface as a 500 (and leak what the database thinks of the value).
 */
export const rejectBadId = (_req: Request, res: Response, next: NextFunction, value: string): void => {
  if (!isObjectId(value)) {
    res.status(404).json({ success: false, message: 'Not found' });
    return;
  }
  next();
};

/** Reply 400 with one clear message. */
export const bad = (res: Response, message: string): void => {
  res.status(400).json({ success: false, message });
};
