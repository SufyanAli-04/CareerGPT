/**
 * Import this FIRST in every test file. It points the app at a throwaway local database and replaces every secret with
 * a fake one BEFORE the app (and its `.env` loader) is imported, so a test can never touch real data or spend real API credits.
 */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/careergpt_test';

// Safety guard: tests wipe collections. They only run against a LOCAL database whose name ends in "_test".
const m = uri.match(/^mongodb:\/\/(?:[^@/]*@)?([^/:?]+)(?::\d+)?\/([^?]+)/);
if (!m || !['127.0.0.1', 'localhost'].includes(m[1]) || !m[2].endsWith('_test')) {
  throw new Error(`Refusing to run tests: TEST_MONGO_URI must be a local database whose name ends in "_test" (got "${uri.replace(/\/\/[^@]*@/, '//***@')}").`);
}

export const ADMIN_EMAIL = 'admin@tests.local';
export const ADMIN_PASSWORD = 'Admin-Test-Pass-1';
export const TEST_JWT_SECRET = 'test-only-jwt-secret-0123456789-abcdefghijklmnopqrstuvwxyz';

Object.assign(process.env, {
  NODE_ENV: 'production', // tests run the production code paths: generic errors, HSTS, no localhost CORS, strict secrets
  MONGO_URI: uri,
  JWT_SECRET: TEST_JWT_SECRET,
  DATA_ENCRYPTION_KEY: crypto.createHash('sha256').update('tests-only-encryption-key').digest('hex'),
  DATA_ENCRYPTION_KEY_PREVIOUS: '',
  CLIENT_URL: 'https://app.tests.local',
  ADMIN_EMAIL,
  ADMIN_PASSWORD_HASH: bcrypt.hashSync(ADMIN_PASSWORD, 4),
  // Anything external is switched off (set to '' so the real .env cannot fill them in).
  GEMINI_API_KEY: '',
  OPENROUTER_API_KEY: '',
  STRIPE_SECRET_KEY: '',
  STRIPE_WEBHOOK_SECRET: '',
  RESEND_API_KEY: '',
  MAIL_FROM: '',
  SENTRY_DSN: process.env.TEST_SENTRY_DSN || '', // only the monitoring test switches this on, and only towards its own local fake server
});
delete process.env.VERCEL;
