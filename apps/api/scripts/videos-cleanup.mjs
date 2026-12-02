// Видаляє відеолекції, які вже не показує жоден матеріал: з Bunny Stream і з таблиці videos.
// Вони з'являються, коли Bunny не відповів під час видалення матеріалу, підтеми, теми чи
// предмета (api тоді лишає запис, щоб спробувати ще раз).
// Відео молодші за grace-період не чіпає. Без --apply тільки показує, що б видалив.
//
// Запуск: npm run videos:cleanup -w @formula/api [-- --apply] [--grace-hours=24]
import pg from 'pg';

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

const { BUNNY_STREAM_LIBRARY_ID: library, BUNNY_STREAM_API_KEY: apiKey } = process.env;
if (apply && (!library || !apiKey)) {
  console.error('BUNNY_STREAM_LIBRARY_ID and BUNNY_STREAM_API_KEY are needed to delete videos');
  process.exit(1);
}
const apiUrl = (process.env.BUNNY_STREAM_API_URL || 'https://video.bunnycdn.com').replace(
  /\/+$/,
  '',
);

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

async function deleteAtBunny(guid) {
  const response = await fetch(`${apiUrl}/library/${library}/videos/${encodeURIComponent(guid)}`, {
    method: 'DELETE',
    headers: { AccessKey: apiKey },
    signal: AbortSignal.timeout(15_000),
  });
  // Якщо його вже нема, це нормально.
  if (!response.ok && response.status !== 404) throw new Error(`HTTP ${response.status}`);
}

try {
  await client.connect();
  const { rows } = await client.query(
    `SELECT v.id, v.bunny_video_id, v.status, v.created_at
     FROM videos v
     WHERE NOT EXISTS (SELECT 1 FROM materials m WHERE m.video_id = v.id)
       AND v.created_at < now() - make_interval(hours => $1::int)
     ORDER BY v.created_at`,
    [Math.floor(graceHours)],
  );

  if (rows.length === 0) {
    console.log('Nothing to remove: every video belongs to a material.');
  }

  let removed = 0;
  let problems = 0;
  for (const row of rows) {
    const line = `${row.bunny_video_id} (${row.status}, ${row.created_at.toISOString().slice(0, 10)})`;
    if (!apply) {
      console.log(`would remove ${line}`);
      continue;
    }
    try {
      await deleteAtBunny(row.bunny_video_id);
      await client.query('DELETE FROM videos WHERE id = $1', [row.id]);
      removed += 1;
      console.log(`removed ${line}`);
    } catch (error) {
      problems += 1;
      console.error(`could not remove ${line}: ${error.message}`);
    }
  }

  if (rows.length > 0) {
    console.log(
      apply
        ? `\nRemoved: ${removed}. Problems: ${problems}.`
        : `\n${rows.length} video(s) would be removed. Run again with --apply to do it.`,
    );
  }
  if (problems > 0) process.exitCode = 1;
} finally {
  await client.end();
}
