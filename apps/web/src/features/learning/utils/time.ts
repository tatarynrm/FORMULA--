import { format } from '@/lib/format';
import { t } from '@/locales';

/** `164` -> `02:44`, `3725` -> `1:02:05`. */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const seconds = String(safe % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
}

/**
 * На скільки годинник пристрою відхиляється від серверного, у мс: `Date.now() + offset` це серверний час.
 * `serverNow` це ISO-час сервера, надісланий разом з даними, `receivedAtMs` час пристрою (мс), коли вони
 * прийшли. Мережеву затримку (кілька мс) ігноруємо. Якщо `serverNow` не читається, поправки нема.
 */
export function clockOffsetMs(serverNow: string, receivedAtMs: number): number {
  const server = Date.parse(serverNow);
  return Number.isFinite(server) ? server - receivedAtMs : 0;
}

/** Цілі секунди від `serverNowMs` до `deadlineAt` (ISO). Ніколи не від'ємні; розпочата секунда рахується за цілу. */
export function secondsUntil(deadlineAt: string, serverNowMs: number): number {
  return Math.max(0, Math.ceil((Date.parse(deadlineAt) - serverNowMs) / 1000));
}

/** A time limit for people: `600` -> `10 хв`, `75` -> `1 хв 15 с`, `45` -> `45 с`. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];

  if (minutes > 0) parts.push(format(t.learning.common.minutes, { minutes }));
  if (seconds > 0 || minutes === 0) parts.push(format(t.learning.common.seconds, { seconds }));
  return parts.join(' ');
}

/** Секунди між початком і кінцем спроби або `null`, поки вона ще відкрита. */
export function elapsedSeconds(startedAt: string, finishedAt: string | null): number | null {
  if (!finishedAt) return null;
  const elapsed = Date.parse(finishedAt) - Date.parse(startedAt);
  return Number.isFinite(elapsed) ? Math.max(0, Math.round(elapsed / 1000)) : null;
}

const DATE_TIME = new Intl.DateTimeFormat('uk-UA', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso));
}
