// Dev-запуск: збирає один раз, потім тримає поруч `tsc --watch` і `node --watch`.
// tsc потрібен (замість запускачів на esbuild), бо Nest DI вимагає emitDecoratorMetadata.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const tscBin = require.resolve('typescript/bin/tsc');
const tscArgs = [tscBin, '-p', 'tsconfig.build.json'];

const initial = spawnSync(process.execPath, tscArgs, { stdio: 'inherit' });
if (initial.status !== 0) {
  console.error('Initial build failed. Fix the errors above, then rerun.');
  process.exit(initial.status ?? 1);
}

// `node --watch` стежить лише за імпортованими файлами, тож зміни в .env (DATABASE_URL, секрети) ігнорувалися б
// до ручного перезапуску. Якщо стежити за .env явно, api перезапускатиметься після правки.
const watchPaths = ['./dist', ...(existsSync('.env') ? ['./.env'] : [])].map(
  (path) => `--watch-path=${path}`,
);

const children = [
  spawn(process.execPath, [...tscArgs, '--watch', '--preserveWatchOutput'], { stdio: 'inherit' }),
  spawn(process.execPath, ['--watch', ...watchPaths, '--watch-preserve-output', 'dist/main.js'], {
    stdio: 'inherit',
  }),
];

const stop = () => children.forEach((child) => child.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
children.forEach((child) =>
  child.on('exit', (code) => {
    stop();
    process.exit(code ?? 0);
  }),
);
