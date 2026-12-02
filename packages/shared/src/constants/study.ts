import type { TestCollection } from './content.js';

/** `practice`: тренування, з поясненнями й таймером на вибір студента. `exam`: суворий режим. */
export const ATTEMPT_MODES = ['practice', 'exam'] as const;
export type AttemptMode = (typeof ATTEMPT_MODES)[number];

/** Колекції, які можна проходити як іспит. */
export const EXAM_COLLECTIONS: readonly TestCollection[] = ['booklet', 'amps'];

/** На іспит завжди дається стільки часу. */
export const EXAM_SECONDS = 150 * 60;

export const EXAM_DAY_MAX = 10;

/** Групи тек, у які студент зберігає. */
export const FOLDER_GROUPS = ['krok1', 'krok2', 'other'] as const;
export type FolderGroup = (typeof FOLDER_GROUPS)[number];

export const FOLDER_NAME_MAX_LENGTH = 60;
export const DICTIONARY_VALUE_MAX_LENGTH = 100;
export const TOPIC_MAX_LENGTH = 150;
