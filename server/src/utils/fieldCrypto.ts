import crypto from 'crypto';

/**
 * Field-level encryption for sensitive personal data (AES-256-GCM).
 *
 * Why: the database already encrypts its disks, but anyone who can read the database itself (a leaked connection string,
 * a backup, a database admin) would see names, phone numbers and whole CVs in plain text. With this, those values are
 * stored as ciphertext and only this server, which holds the key, can read them.
 *
 *  - Key:     DATA_ENCRYPTION_KEY = 64 hex characters (32 bytes). Generate: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
 *  - Rotation: put the old key in DATA_ENCRYPTION_KEY_PREVIOUS; values written with it can still be read.
 *  - Without a key nothing is encrypted (a warning is logged in production) and the app works exactly as before.
 *  - Old plaintext values stay readable, so turning this on never breaks existing data. `npm run encrypt-data` converts them.
 *  - GCM is authenticated: a value that was tampered with fails to decrypt instead of returning garbage.
 */
const PREFIX = 'enc:v1:';
const b64 = (b: Buffer) => b.toString('base64url');

const readKey = (name: string): Buffer | null => {
  const raw = (process.env[name] || '').trim();
  if (!raw) return null;
  if (!/^[0-9a-f]{64}$/i.test(raw)) {
    // A key that is set but wrong must never silently turn encryption off.
    throw new Error(`${name} must be exactly 64 hex characters (32 bytes). Generate one with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`);
  }
  return Buffer.from(raw, 'hex');
};

const current = readKey('DATA_ENCRYPTION_KEY');
const previous = readKey('DATA_ENCRYPTION_KEY_PREVIOUS');

if (!current && (process.env.NODE_ENV === 'production' || process.env.VERCEL)) {
  console.warn('⚠️  DATA_ENCRYPTION_KEY is not set: phone numbers, dates of birth, postcodes and CV text are stored unencrypted.');
}

export const encryptionEnabled = (): boolean => !!current;
export const isEncrypted = (v: unknown): boolean => typeof v === 'string' && v.startsWith(PREFIX);

export const encryptField = (value: any): any => {
  if (typeof value !== 'string' || value === '' || isEncrypted(value) || !current) return value;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', current, iv);
  const ct = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `${PREFIX}${b64(iv)}.${b64(cipher.getAuthTag())}.${b64(ct)}`;
};

let warnedUnreadable = false;
export const decryptField = (value: any): any => {
  if (!isEncrypted(value)) return value; // plaintext (written before encryption was on) is returned as it is
  const [ivB, tagB, ctB] = (value as string).slice(PREFIX.length).split('.');
  for (const key of [current, previous]) {
    if (!key) continue;
    try {
      const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB, 'base64url'));
      d.setAuthTag(Buffer.from(tagB, 'base64url'));
      return Buffer.concat([d.update(Buffer.from(ctB, 'base64url')), d.final()]).toString('utf8');
    } catch {
      /* try the next key */
    }
  }
  if (!warnedUnreadable) {
    warnedUnreadable = true;
    console.error('A stored value could not be decrypted: DATA_ENCRYPTION_KEY is missing or is not the key it was written with.');
  }
  return '';
};
