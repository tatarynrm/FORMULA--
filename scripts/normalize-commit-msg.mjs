import { readFile, writeFile } from 'node:fs/promises';

const messagePath = process.argv[2];

if (!messagePath) {
  process.exit(0);
}

const message = await readFile(messagePath, 'utf8');
const lines = message.split(/\r?\n/);
const header = lines[0] ?? '';
const normalized = header.replace(/^([a-z][a-z0-9-]*(?:\([^)]+\))?!?):[ \t]*(?=\S)/i, '$1: ');

if (normalized !== header) {
  lines[0] = normalized;
  await writeFile(messagePath, lines.join('\n'), 'utf8');
  console.log('Added the required space after the commit type.');
}
