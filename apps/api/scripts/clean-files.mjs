// Видаляє завантажені файли, які більше ніхто не використовує:
//   * записи в `files`, на які не посилається жоден матеріал, питання, варіант, аватар чи форматований текст;
//   * байти в теці сховища (або в S3 bucket, при STORAGE_DRIVER=s3), для яких немає запису
//     (невдале чи перерване завантаження).
// Файли молодші за період відстрочки не чіпає, бо завантаження ще може чекати, поки його до чогось
// прикріплять. Без --apply лише показує, що було б видалено.
//
// Використання: npm run files:cleanup -w @formula/api [-- --apply] [--grace-hours=24]
import { readdir, rm, stat } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import pg from 'pg';

import { openBucket } from './lib/s3.mjs';
import { openAdmStorage } from './lib/adm-storage.mjs';

const apply = process.argv.includes('--apply');
const graceArgument = process.argv.find((argument) => argument.startsWith('--grace-hours='));
const graceHours = graceArgument ? Number(graceArgument.split('=')[1]) : 24;

if (!Number.isFinite(graceHours) || graceHours < 0) {
  console.error('--grace-hours must be a number of hours (0 or more)');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set (see apps/api/.env.example)');
  process.exit(1);
}

const storageDir = resolve(process.env.STORAGE_DIR ?? './storage');
const graceMs = graceHours * 60 * 60 * 1000;
const adm = process.env.STORAGE_DRIVER === 'adm' ? openAdmStorage() : null;
const bucket = process.env.STORAGE_DRIVER === 's3' ? openBucket() : null;
/** Ключі, які пише api. Усе інше в bucket не наше, його не видаляємо. */
const OWN_KEY = /^\d{4}-\d{2}\/[0-9a-f-]{36}(\.\w{1,9})?$/;
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

/** Усі файли в `directory`: шляхи відносно кореня сховища зі слешами вперед. */
async function listFiles(directory) {
  const found = [];
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...(await listFiles(path)));
    else found.push(relative(storageDir, path).split(sep).join('/'));
  }
  return found;
}

const removeBytes = (key) =>
  adm ? adm.remove(key) : bucket ? bucket.remove(key) : rm(join(storageDir, key), { force: true });

/** Збережені файли з часом останньої зміни. */
async function listStored() {
  if (bucket) {
    return [...(await bucket.list())]
      .filter(([key]) => OWN_KEY.test(key))
      .map(([key, object]) => ({ key, modifiedAt: object.modifiedAt.getTime() }));
  }
  const stored = [];
  for (const key of await listFiles(storageDir)) {
    stored.push({ key, modifiedAt: (await stat(join(storageDir, key))).mtimeMs });
  }
  return stored;
}

try {
  await client.connect();
  const mode = apply ? 'DELETING' : 'dry run (add --apply to delete)';
  const place = bucket ? `S3 bucket ${bucket.name}` : storageDir;
  console.log(`Storage: ${place}\nGrace period: ${graceHours} h\nMode: ${mode}\n`);

  // 1. Записи, на які ніхто не посилається.
  const unused = await client.query(
    `SELECT f.id, f.storage_key, f.purpose, f.original_name
     FROM files f
     WHERE f.created_at < now() - ($1::int * interval '1 hour')
       AND NOT EXISTS (SELECT 1 FROM materials m WHERE m.file_id = f.id)
       AND NOT EXISTS (SELECT 1 FROM questions q WHERE q.image_file_id = f.id)
       AND NOT EXISTS (SELECT 1 FROM question_options o WHERE o.image_file_id = f.id)
       AND NOT EXISTS (SELECT 1 FROM user_profiles p WHERE p.avatar_file_id = f.id)
       AND NOT EXISTS (SELECT 1 FROM chat_messages cm WHERE cm.image_file_id = f.id)
       AND NOT EXISTS (SELECT 1 FROM subtopics s WHERE position(f.id::text in s.description_html) > 0)
       AND NOT EXISTS (SELECT 1 FROM menu_pages mp WHERE position(f.id::text in mp.body_html) > 0)
     ORDER BY f.created_at`,
    [Math.floor(graceHours)],
  );

  console.log(`Unused file records: ${unused.rowCount}`);
  for (const row of unused.rows) {
    console.log(`  ${row.purpose.padEnd(8)} ${row.storage_key}  (${row.original_name})`);
    if (apply) {
      await client.query('DELETE FROM files WHERE id = $1', [row.id]);
      await removeBytes(row.storage_key);
    }
  }

  // 2. Байти без запису.
  const known = new Set(
    (await client.query('SELECT storage_key FROM files')).rows.map((row) => row.storage_key),
  );
  const loose = (await listStored())
    .filter(({ key, modifiedAt }) => !known.has(key) && Date.now() - modifiedAt >= graceMs)
    .map(({ key }) => key);

  console.log(`\nStored files without a record: ${loose.length}`);
  for (const key of loose) {
    console.log(`  ${key}`);
    if (apply) await removeBytes(key);
  }

  console.log(apply ? '\nDone.' : '\nNothing was deleted (dry run).');
} finally {
  await client.end();
}
