import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

const isProduction = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;

// Values people copy from an example file. A secret like this is public knowledge, so it counts as "not set".
const PLACEHOLDER_SECRETS = new Set(['', 'fallback_secret', 'your_jwt_secret_here', 'secret', 'changeme', 'change_me', 'jwt_secret', 'supersecret']);

/**
 * The key that signs every login token. Whoever knows it can mint a valid token for any account, admin included,
 * so there is NO default value in the code.
 *  - Production: the server refuses to start unless JWT_SECRET is set to something long and non-placeholder.
 *  - Development: if it is missing, a random one is generated for this run (logins end when the server restarts).
 */
/**
 * The database connection string carries the database password, so it only ever comes from the environment.
 * Production has no default: a missing value stops the server with a clear message instead of quietly using a local database.
 * (The local development fallback has no credentials in it.)
 */
const resolveMongoUri = (): string => {
  const given = (process.env.MONGO_URI || '').trim();
  if (given) return given;
  if (isProduction) throw new Error('MONGO_URI is not set. Add your database connection string to the backend environment variables.');
  return 'mongodb://127.0.0.1:27017/careergpt';
};

const resolveJwtSecret = (): string => {
  const given = (process.env.JWT_SECRET || '').trim();
  const weak = PLACEHOLDER_SECRETS.has(given.toLowerCase()) || given.length < 32;
  if (!weak) return given;
  if (isProduction) {
    throw new Error(
      'JWT_SECRET is missing, a placeholder, or shorter than 32 characters. Set a long random value in the backend environment. ' +
        "Generate one with: node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\""
    );
  }
  console.warn('⚠️  JWT_SECRET is not set (or is weak): using a random one for this run. Everyone is signed out when the server restarts.');
  return crypto.randomBytes(48).toString('hex');
};

export const env = {
  PORT: process.env.PORT || '5000',
  MONGO_URI: resolveMongoUri(),
  JWT_SECRET: resolveJwtSecret(),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY || '',
  NODE_ENV: process.env.NODE_ENV || 'development',
  // Production = NODE_ENV=production OR running on Vercel, so a missing NODE_ENV on a deployment can never switch protections off.
  IS_PRODUCTION: isProduction,
  // Developer-only extras (stack traces in responses, request logging, error details). They need an EXPLICIT NODE_ENV=development
  // and are never on in production or on Vercel; an unset NODE_ENV does not count.
  DEBUG: process.env.NODE_ENV === 'development' && !isProduction,
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || '',
  // Admin sign-in. The password is never stored in code: only a bcrypt hash lives in the backend environment.
  ADMIN_EMAIL: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  ADMIN_PASSWORD_HASH: (process.env.ADMIN_PASSWORD_HASH || '').trim(),
  // Password-reset email (Resend). Without both, reset emails are NOT sent and the app says so.
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  MAIL_FROM: process.env.MAIL_FROM || '',
};
