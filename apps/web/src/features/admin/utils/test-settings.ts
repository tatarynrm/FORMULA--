import type { AdminTest } from '@formula/shared';

import type { UpdateTestInput } from '../api/tests-api';
import type { TestSettingsDraft } from '../types';

// Ліміти api (`timeLimitSeconds` і `year` у DTO тестів).
export const TIME_LIMIT_MIN_SECONDS = 10;
export const TIME_LIMIT_MAX_SECONDS = 24 * 3600;
export const YEAR_MIN = 1900;
export const YEAR_MAX = 2200;

/** Максимальна довжина вільних текстових полів (api вимагає те саме). */
export const TEST_TEXT_LIMITS = { description: 2000, category: 100, specialty: 100 } as const;

const emptyToNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

function secondsToMinutesText(seconds: number): string {
  const minutes = seconds / 60;
  if (Number.isInteger(minutes)) return String(minutes);
  return String(Math.round(minutes * 100) / 100).replace('.', ',');
}

/** "30" або "1,5" (хвилини) -> секунди, або `null`, коли текст не є валідним лімітом. */
export function parseTimeLimitSeconds(minutes: string): number | null {
  const normalized = minutes.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;

  const seconds = Math.round(Number(normalized) * 60);
  return seconds >= TIME_LIMIT_MIN_SECONDS && seconds <= TIME_LIMIT_MAX_SECONDS ? seconds : null;
}

/** "2025" -> 2025. `undefined` для порожнього поля, `null`, коли це не валідний рік. */
export function parseYear(value: string): number | null | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  if (!/^\d{4}$/.test(trimmed)) return null;

  const year = Number(trimmed);
  return year >= YEAR_MIN && year <= YEAR_MAX ? year : null;
}

/**
 * Які поля тесту редагує форма. `time-limit`: лише загальний час (у тесту підтеми немає
 * власної назви). `collection`: назва, опис, загальний час та категорія, рік і
 * спеціальність тесту бази, буклета чи AMPS.
 */
export type SettingsScope = 'time-limit' | 'subtopic' | 'collection';

export function settingsFromTest(test: AdminTest): TestSettingsDraft {
  return {
    title: test.title,
    isFree: test.isFree,
    description: test.description ?? '',
    timeLimitEnabled: test.timeLimitSeconds !== null,
    timeLimitMinutes:
      test.timeLimitSeconds === null ? '' : secondsToMinutesText(test.timeLimitSeconds),
    category: test.category ?? '',
    year: test.year === null ? '' : String(test.year),
    specialty: test.specialty ?? '',
    topic: test.topic ?? '',
    examDay: test.examDay === null ? '' : String(test.examDay),
  };
}

/** Загальний час форми в секундах: `null`, коли ліміт вимкнений (або його текст невалідний). */
export function timeLimitOf(settings: TestSettingsDraft): number | null {
  return settings.timeLimitEnabled ? parseTimeLimitSeconds(settings.timeLimitMinutes) : null;
}

/** Текст форми для порівняння, щоб знати, чи щось змінилось після останнього збереження. */
export function settingsSnapshot(settings: TestSettingsDraft, scope: SettingsScope): string {
  const timeLimit = settings.timeLimitEnabled ? settings.timeLimitMinutes.trim() : null;
  if (scope === 'time-limit') return JSON.stringify({ timeLimit });
  if (scope === 'subtopic')
    return JSON.stringify({ title: settings.title.trim(), timeLimit, isFree: settings.isFree });

  return JSON.stringify({
    title: settings.title.trim(),
    description: settings.description.trim(),
    timeLimit,
    category: settings.category.trim(),
    year: settings.year.trim(),
    specialty: settings.specialty.trim(),
    topic: settings.topic.trim(),
    examDay: settings.examDay,
  });
}

/**
 * Тіло `PATCH /admin/tests/:id` для форми налаштувань (вважаємо ввід валідним, див.
 * `validateTest`). Надсилаються лише поля з поточної області, тож збереження ліміту часу тесту
 * підтеми ніколи нічого іншого не чіпає.
 */
export function settingsToPatch(
  settings: TestSettingsDraft,
  scope: SettingsScope,
): UpdateTestInput {
  const timeLimitSeconds = timeLimitOf(settings);
  if (scope === 'time-limit') return { timeLimitSeconds };
  if (scope === 'subtopic')
    return { title: settings.title.trim(), timeLimitSeconds, isFree: settings.isFree };

  return {
    title: settings.title.trim(),
    description: emptyToNull(settings.description),
    timeLimitSeconds,
    category: emptyToNull(settings.category),
    year: parseYear(settings.year) ?? null,
    specialty: emptyToNull(settings.specialty),
    topic: emptyToNull(settings.topic),
    examDay: settings.examDay ? Number(settings.examDay) : null,
  };
}
