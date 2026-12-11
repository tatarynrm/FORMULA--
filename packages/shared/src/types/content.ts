import type { ContentStatus, MaterialKind, VideoStatus } from '../constants/content.js';

interface MaterialBase {
  id: string;
  kind: MaterialKind;
  title: string;
  sortOrder: number;
  /** Доступний усім без купівлі теми. */
  isFree: boolean;
}

/** Документ або відео, яке завантажили звичайним файлом. fileId відкривається на /api/files/:id. */
export interface FileMaterial extends MaterialBase {
  source: 'file';
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

/** Стан відеолекції, що лежить у Bunny Stream. */
export interface MaterialVideo {
  id: string;
  status: VideoStatus;
  /** Прогрес обробки в Bunny, 0-100, поки status = processing. */
  progress: number | null;
  durationSeconds: number | null;
  sizeBytes: number | null;
}

/** Відеолекція в Bunny Stream. Грається через GET /materials/:id/playback. */
export interface StreamMaterial extends MaterialBase {
  source: 'stream';
  kind: 'video';
  video: MaterialVideo;
}

/** Відео чи документ підтеми. */
export type Material = FileMaterial | StreamMaterial;

/** Усе, що потрібно браузеру, щоб відправити відео прямо в Bunny Stream (протокол TUS). */
export interface VideoUploadTicket {
  /** Адреса TUS. */
  endpoint: string;
  libraryId: string;
  /** id відео в Bunny, створеного для цього завантаження. */
  videoId: string;
  signature: string;
  /** Unix-секунди, після цього підпис не працює. */
  expiresAt: number;
}

export interface VideoUploadSession {
  material: StreamMaterial;
  upload: VideoUploadTicket;
}

/** Недовга адреса плеєра для одного відео. */
export interface VideoPlayback {
  embedUrl: string;
  expiresAt: string;
}

export interface VideoSettings {
  /** false, поки не задані ключі Bunny Stream: тоді відео вантажаться у звичайне сховище. */
  enabled: boolean;
  maxBytes: number;
  mimeTypes: string[];
}

// ---- Для адмінки ----

export interface AdminSubject {
  id: string;
  title: string;
  description: string | null;
  status: ContentStatus;
  sortOrder: number;
  topicCount: number;
}

export interface AdminSubtopicSummary {
  id: string;
  topicId: string;
  title: string;
  status: ContentStatus;
  isFree: boolean;
  sortOrder: number;
  materialCount: number;
  testCount: number;
}

export interface AdminTopic {
  id: string;
  subjectId: string;
  title: string;
  status: ContentStatus;
  sortOrder: number;
  subtopics: AdminSubtopicSummary[];
}

/** Предмет з усім деревом, для екрана тем. */
export interface AdminSubjectTree extends AdminSubject {
  topics: AdminTopic[];
}

export interface AdminSubtopic extends AdminSubtopicSummary {
  descriptionHtml: string;
  descriptionIsFree: boolean;
  subjectId: string;
  subjectTitle: string;
  topicTitle: string;
  materials: Material[];
}

// ---- Для студента ----

export interface StudentSubtopicSummary {
  id: string;
  title: string;
  isFree: boolean;
  /** Безкоштовна або студенту видали доступ. Закриті підтеми показують замок замість вмісту. */
  hasAccess: boolean;
  /** Хоч один опис, матеріал або тест доступний без відкриття всього розділу. */
  hasFreeContent: boolean;
  testCount: number;
}

export interface StudentTopic {
  id: string;
  title: string;
  subtopics: StudentSubtopicSummary[];
}

export interface StudentSubject {
  id: string;
  title: string;
  description: string | null;
  /** Студенту відкрито весь предмет, тож усі підтеми (і майбутні теж) доступні. */
  hasFullAccess: boolean;
  topics: StudentTopic[];
}

/** Закритий опис і платні матеріали приховані, якщо студент ще не має повного доступу. */
export interface StudentSubtopic {
  id: string;
  title: string;
  isFree: boolean;
  hasAccess: boolean;
  hasFreeContent: boolean;
  subjectId: string;
  subjectTitle: string;
  topicTitle: string;
  descriptionHtml: string;
  descriptionIsFree: boolean;
  materials: Material[];
}

/** Доступ одного студента до цілого предмета (вигляд для адміна): до кожної його підтеми, наявної й майбутньої. */
export interface SubjectGrant {
  subjectId: string;
  subjectTitle: string;
  source: 'manual' | 'payment';
  createdAt: string;
}

/** Доступ одного студента до однієї підтеми (вигляд для адміна). */
export interface SubtopicGrant {
  subtopicId: string;
  subtopicTitle: string;
  topicTitle: string;
  subjectTitle: string;
  source: 'manual' | 'payment';
  createdAt: string;
}

/** Підтема з її місцем у дереві: їх показує список вибору для видачі доступу. */
export interface CatalogSubtopic {
  id: string;
  title: string;
  isFree: boolean;
  topicId: string;
  topicTitle: string;
  subjectId: string;
  subjectTitle: string;
}

export interface UploadedFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
}
