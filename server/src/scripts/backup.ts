/**
 * Saves a copy of the database to disk, and can load it back.
 *
 *   cd server
 *   npm run backup                              -> server/backups/<date-time>/<collection>.json
 *   npm run restore -- backups/<folder> --yes   -> loads a backup into EMPTY collections (add --force to replace)
 *
 * It uses MONGO_URI from server/.env (the Atlas string for production). It only reads when backing up.
 *
 * Keep the backup folder private: it holds password hashes and personal data, and is git-ignored on purpose.
 * Résumé text, phone numbers, dates of birth and postcodes are stored ENCRYPTED, so a backup is only readable
 * together with DATA_ENCRYPTION_KEY: store that key separately (a password manager), never inside the backup.
 * Login sessions and sign-in attempt counters are left out on purpose; people simply sign in again after a restore.
 */
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from '../config/env';

const { EJSON } = mongoose.mongo.BSON;

const SKIP = new Set(['sessions', 'loginattempts', 'auditlogs']);

const args = process.argv.slice(2);
const flag = (f: string) => args.includes(f);

const connect = async () => {
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
  console.log(`Connected to ${mongoose.connection.host}/${mongoose.connection.name}`);
};

const backup = async () => {
  await connect();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const dir = path.resolve(process.cwd(), 'backups', stamp);
  fs.mkdirSync(dir, { recursive: true });
  const manifest: Record<string, number> = {};
  const collections = (await mongoose.connection.db!.listCollections().toArray()).map((c) => c.name).filter((n) => !n.startsWith('system.'));
  for (const name of collections.sort()) {
    if (SKIP.has(name)) continue;
    const docs = await mongoose.connection.collection(name).find({}).toArray();
    fs.writeFileSync(path.join(dir, `${name}.json`), EJSON.stringify(docs, { relaxed: false }, 2));
    manifest[name] = docs.length;
    console.log(`  ${name.padEnd(16)} ${docs.length} documents`);
  }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ database: mongoose.connection.name, createdAt: new Date().toISOString(), counts: manifest }, null, 2));
  console.log(`\nBackup saved to ${dir}\nKeep it private, and keep DATA_ENCRYPTION_KEY somewhere separate.`);
};

const restore = async () => {
  const folder = args.find((a) => !a.startsWith('--'));
  if (!folder) throw new Error('Usage: npm run restore -- backups/<folder> --yes   (add --force to replace existing data)');
  const dir = path.resolve(process.cwd(), folder);
  if (!fs.existsSync(path.join(dir, 'manifest.json'))) throw new Error(`${dir} is not a backup folder (no manifest.json).`);
  if (!flag('--yes')) throw new Error('Add --yes to confirm that you want to load this backup into the connected database.');
  await connect();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'manifest.json');
  for (const f of files) {
    const name = f.replace(/\.json$/, '');
    const col = mongoose.connection.collection(name);
    const existing = await col.countDocuments();
    if (existing > 0 && !flag('--force')) {
      console.log(`  ${name.padEnd(16)} SKIPPED (already has ${existing} documents; use --force to replace them)`);
      continue;
    }
    const docs = EJSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as any[];
    if (existing > 0) await col.deleteMany({});
    if (docs.length) await col.insertMany(docs, { ordered: false });
    console.log(`  ${name.padEnd(16)} restored ${docs.length} documents`);
  }
  console.log('\nRestore finished. Everyone signs in again (sessions are not part of a backup).');
};

(async () => {
  try {
    await (flag('--restore') ? restore() : backup());
    process.exit(0);
  } catch (err) {
    console.error('Failed:', (err as Error).message);
    process.exit(1);
  }
})();
