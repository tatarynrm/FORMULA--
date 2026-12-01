import type { FolderGroup } from '../constants/study.js';
import type { TestCollection } from '../constants/content.js';
import type { StudentOption } from './tests.js';

// ---- Folders and saved items ----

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
 * Where to put a saved item: an existing folder (`id`), or a folder by group and name which is
 * created when the student does not have it yet. `null` means "no folder" (the student skipped).
 */
export type FolderChoice = { id: string } | { group: FolderGroup; name: string } | null;

export interface SavedQuestionItem {
  questionId: string;
  folderId: string | null;
  body: string;
  /** 1-based number of the question in its test. */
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
  /** Published base tests of this topic right now. */
  testCount: number;
}

export interface SavedOverview {
  folders: UserFolder[];
  presets: FolderPreset[];
  /** Saved whole tests: test id -> folder id (`null` without a folder). */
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
   * The right answer with explanations. Only after the student has finished this test at least
   * once, and never while an exam of it is running.
   */
  answer: {
    correctOptionIds: string[];
    explanation: string | null;
    optionExplanations: Record<string, string>;
  } | null;
}

// ---- Lists the team manages ----

export const DICTIONARY_KINDS = ['category', 'year', 'specialty', 'base_subject'] as const;
export type DictionaryKind = (typeof DICTIONARY_KINDS)[number];

export interface DictionaryEntry {
  id: string;
  kind: DictionaryKind;
  value: string;
}
