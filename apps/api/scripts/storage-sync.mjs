// Переносить завантажені файли між текою на сервері та S3 bucket за таблицею `files`.
// Можна запускати знову й знову: файли, що вже на місці з правильним розміром, пропускаються.
// Нічого не видаляється.
//
//   node scripts/storage-sync.mjs              тека -> bucket (перед STORAGE_DRIVER=s3)
//   node scripts/storage-sync.mjs --check      лише показати, чого бракує в bucket
//   node scripts/storage-sync.mjs --download   bucket -> тека (щоб повернутися до локального сховища)
//
// У Docker:  docker compose -f docker-compose.prod.yml --env-file .env.production \
//               run --rm --no-deps api node scripts/storage-sync.mjs
import { stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

import pg from 'pg';

import { openBucket } from './lib/s3.mjs';
import { openAdmStorage } from './lib/adm-storage.mjs';

const check = process.argv.includes('--check');
const download = process.argv.includes('--download');
const useAdm = process.env.STORAGE_TARGET === 'adm' || process.env.STORAGE_DRIVER === 'adm';
if (check && download) {
  console.error('Use either --check or --download');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set (see apps/api/.env.example)');
  process.exit(1);
}

const storageDir = resolve(process.env.STORAGE_DIR ?? './storage');
const siteMediaDir = resolve(process.env.SITE_MEDIA_DIR ?? './storage/uploads');
const bucket = useAdm ? null : openBucket();
const adm = useAdm ? openAdmStorage() : null;
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

function localPath(key) {
  const isSiteMedia = key.startsWith('site-media/');
  const root = isSiteMedia ? siteMediaDir : storageDir;
  const relativeKey = isSiteMedia ? key.slice('site-media/'.length) : key;
  const path = resolve(root, relativeKey);
  if (path !== root && !path.startsWith(root + sep)) throw new Error(`Invalid storage key: ${key}`);
  return path;
}

async function remoteSize(key) {
  if (adm) return adm.size(key);
  const item = (await bucket.list()).get(key);
  return item?.size ?? null;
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
  console.log(
    `Files in the database: ${rows.length}\nRemote storage: ${adm ? process.env.ADM_STORAGE_HOST : bucket.name}\n`,
  );

  for (const [index, row] of rows.entries()) {
    const key = row.storage_key;
    const expected = Number(row.size_bytes);
    const remoteFileSize = await remoteSize(key);
    const inBucket = remoteFileSize === expected;
    const progress = `[${index + 1}/${rows.length}] ${key}`;

    try {
      if (download) {
        if ((await localSize(key)) === expected) present += 1;
        else if (!inBucket) problems.push(`${key}: not in remote storage (or has another size)`);
        else {
          if (adm) await adm.download(key, localPath(key));
          else await bucket.download(key, localPath(key));
          copied += 1;
          console.log(`${progress} downloaded`);
        }
      } else if (inBucket) present += 1;
      else if (check) problems.push(`${key}: not in remote storage (or has another size)`);
      else {
        const size = await localSize(key);
        if (size === null) problems.push(`${key}: not found in ${storageDir}`);
        else if (size !== expected) {
          problems.push(`${key}: ${size} bytes on disk, ${expected} in the database`);
        } else {
          if (adm) await adm.upload(localPath(key), key);
          else await bucket.upload(localPath(key), key, row.mime_type);
          copied += 1;
          console.log(`${progress} uploaded`);
        }
      }
    } catch (error) {
      problems.push(`${key}: ${error.message}`);
    }
  }

  // Питаємо bucket ще раз, а не вважаємо, що кожне завантаження дійшло повністю.
  if (!check && !download && copied > 0) {
    for (const row of rows) {
      const size = await remoteSize(row.storage_key);
      if (size !== Number(row.size_bytes)) {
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
