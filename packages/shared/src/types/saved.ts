import type { FolderGroup } from '../constants/study.js';
import type { TestCollection } from '../constants/content.js';
import type { StudentOption } from './tests.js';

// ---- Папки та збережені елементи ----

export interface UserFolder {
  id: string;
  group: FolderGroup;
  name: string;
}

export interface FolderPreset {
  id: string;
  group: FolderGroup;
  name: string;
}

/**
 * Куди покласти збережений елемент: в існуючу папку (`id`) або в папку за групою й назвою,
 * яку створимо, якщо в студента її ще немає. `null` означає "без папки" (студент пропустив).
 */
export type FolderChoice = { id: string } | { group: FolderGroup; name: string } | null;

export interface SavedQuestionItem {
  questionId: string;
  folderId: string | null;
  body: string;
  /** Номер питання у своєму тесті, починаючи з 1. */
  position: number;
  testId: string;
  testTitle: string;
  collection: TestCollection;
}

export interface SavedTopicItem {
  id: string;
  folderId: string | null;
  subject: string;
  topic: string;
  /** Опубліковані базові тести цієї теми на цей момент. */
  testCount: number;
}

export interface SavedOverview {
  folders: UserFolder[];
  presets: FolderPreset[];
  /** Збережені тести цілком: id тесту -> id папки (`null`, якщо без папки). */
  testFolders: Record<string, string | null>;
  questions: SavedQuestionItem[];
  topics: SavedTopicItem[];
}

/** One saved question opened from "Збережені". */
export interface SavedQuestionDetail {
  questionId: string;
  body: string;
  imageFileId: string | null;
  testId: string;
  testTitle: string;
  options: StudentOption[];
  /**
   * Правильна відповідь з поясненнями. Лише після того, як студент хоча б раз завершив цей
   * тест, і ніколи, поки триває його іспит.
   */
  answer: {
    correctOptionIds: string[];
    explanation: string | null;
    optionExplanations: Record<string, string>;
  } | null;
}

// ---- Списки, якими керує команда ----

export const DICTIONARY_KINDS = ['category', 'year', 'specialty', 'base_subject'] as const;
export type DictionaryKind = (typeof DICTIONARY_KINDS)[number];

export interface DictionaryEntry {
  id: string;
  kind: DictionaryKind;
  value: string;
}
