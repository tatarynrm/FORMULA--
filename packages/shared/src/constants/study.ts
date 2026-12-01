import type { TestCollection } from './content.js';

/** `practice`: training, with explanations and the timer as the student likes. `exam`: strict. */
export const ATTEMPT_MODES = ['practice', 'exam'] as const;
export type AttemptMode = (typeof ATTEMPT_MODES)[number];

/** Collections that can be taken as an exam. */
export const EXAM_COLLECTIONS: readonly TestCollection[] = ['booklet', 'amps'];

/** An exam always has this much time. */
export const EXAM_SECONDS = 150 * 60;

export const EXAM_DAY_MAX = 10;

/** Groups of folders a student saves into. */
export const FOLDER_GROUPS = ['krok1', 'krok2', 'other'] as const;
export type FolderGroup = (typeof FOLDER_GROUPS)[number];

export const FOLDER_NAME_MAX_LENGTH = 60;
export const DICTIONARY_VALUE_MAX_LENGTH = 100;
export const TOPIC_MAX_LENGTH = 150;
