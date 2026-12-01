// Moves the uploaded files between the server folder and the S3 bucket, following the `files`
// table. Safe to run again and again: files that are already there with the right size are skipped.
// Nothing is ever deleted.
//
//   node scripts/storage-sync.mjs              folder -> bucket (before STORAGE_DRIVER=s3)
//   node scripts/storage-sync.mjs --check      only report what the bucket is missing
//   node scripts/storage-sync.mjs --download   bucket -> folder (to go back to local storage)
//
// In Docker:  docker compose -f docker-compose.prod.yml --env-file .env.production \
//               run --rm --no-deps api node scripts/storage-sync.mjs
import { stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

import pg from 'pg';

import { openBucket } from './lib/s3.mjs';

const check = process.argv.includes('--check');
const download = process.argv.includes('--download');
if (check && download) {
  console.error('Use either --check or --download');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set (see apps/api/.env.example)');
  process.exit(1);
}

const storageDir = resolve(process.env.STORAGE_DIR ?? './storage');
const bucket = openBucket();
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

function localPath(key) {
  const path = resolve(storageDir, key);
  if (!path.startsWith(storageDir + sep)) throw new Error(`Invalid storage key: ${key}`);
  return path;
}

async function localSize(key) {
  try {
    return (await stat(localPath(key))).size;
  } catch {
    return null;
  }
}

const problems = [];
let copied = 0;
let present = 0;

try {
  await client.connect();
  const { rows } = await client.query(
    'SELECT storage_key, mime_type, size_bytes FROM files ORDER BY created_at',
  );
  const remote = await bucket.list();
  console.log(`Files in the database: ${rows.length}\nBucket: ${bucket.name}\n`);

  for (const [index, row] of rows.entries()) {
    const key = row.storage_key;
    const expected = Number(row.size_bytes);
    const inBucket = remote.get(key)?.size === expected;
    const progress = `[${index + 1}/${rows.length}] ${key}`;

    try {
      if (download) {
        if ((await localSize(key)) === expected) present += 1;
        else if (!inBucket) problems.push(`${key}: not in the bucket`);
        else {
          await bucket.download(key, localPath(key));
          copied += 1;
          console.log(`${progress} downloaded`);
        }
      } else if (inBucket) present += 1;
      else if (check) problems.push(`${key}: not in the bucket (or has another size)`);
      else {
        const size = await localSize(key);
        if (size === null) problems.push(`${key}: not found in ${storageDir}`);
        else if (size !== expected) {
          problems.push(`${key}: ${size} bytes on disk, ${expected} in the database`);
        } else {
          await bucket.upload(localPath(key), key, row.mime_type);
          copied += 1;
          console.log(`${progress} uploaded`);
        }
      }
    } catch (error) {
      problems.push(`${key}: ${error.message}`);
    }
  }

  // Ask the bucket again instead of trusting that every upload arrived complete.
  if (!check && !download && copied > 0) {
    const after = await bucket.list();
    for (const row of rows) {
      const size = after.get(row.storage_key)?.size;
      if (size !== undefined && size !== Number(row.size_bytes)) {
        problems.push(`${row.storage_key}: wrong size in the bucket after the upload`);
      }
    }
  }
} catch (error) {
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : error);
  process.exit(1);
} finally {
  await client.end().catch(() => undefined);
}

console.log(`\nAlready there: ${present}\nCopied: ${copied}\nProblems: ${problems.length}`);
for (const problem of problems) console.log(`  ${problem}`);
process.exitCode = problems.length > 0 ? 1 : 0;
