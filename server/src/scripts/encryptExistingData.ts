/**
 * One-off, safe to re-run: encrypts sensitive values that were saved before DATA_ENCRYPTION_KEY was set.
 *
 *   cd server
 *   npm run encrypt-data -- --dry-run     (only counts what would change)
 *   npm run encrypt-data                  (does it)
 *
 * It reads MONGO_URI and DATA_ENCRYPTION_KEY from server/.env, so run it with the Atlas string to convert production.
 * Values that are already encrypted are skipped. Nothing is deleted.
 */
import mongoose from 'mongoose';
import { env } from '../config/env';
import { encryptField, encryptionEnabled, isEncrypted } from '../utils/fieldCrypto';

const TARGETS: { collection: string; fields: string[] }[] = [
  { collection: 'users', fields: ['phoneNumber', 'dateOfBirth', 'postalCode'] },
  { collection: 'resumes', fields: ['rawText'] },
];

(async () => {
  const dry = process.argv.includes('--dry-run');
  if (!encryptionEnabled()) {
    console.error('DATA_ENCRYPTION_KEY is not set in server/.env. Set it first, then run this again.');
    process.exit(1);
  }
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  console.log(`Connected to ${mongoose.connection.host}/${mongoose.connection.name}${dry ? '  (dry run, nothing will change)' : ''}`);
  for (const { collection, fields } of TARGETS) {
    const col = mongoose.connection.collection(collection);
    let changed = 0;
    let scanned = 0;
    for await (const doc of col.find({}, { projection: Object.fromEntries(fields.map((f) => [f, 1])) })) {
      scanned++;
      const $set: Record<string, unknown> = {};
      for (const f of fields) {
        const v = (doc as any)[f];
        if (typeof v === 'string' && v !== '' && !isEncrypted(v)) $set[f] = encryptField(v);
      }
      if (Object.keys($set).length) {
        changed++;
        if (!dry) await col.updateOne({ _id: doc._id }, { $set });
      }
    }
    console.log(`${collection}: scanned ${scanned}, ${dry ? 'would encrypt' : 'encrypted'} ${changed}`);
  }
  await mongoose.disconnect();
})().catch((e) => {
  console.error('Failed:', e.message);
  process.exit(1);
});
