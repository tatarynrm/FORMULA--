export const CONTENT_STATUSES = ['draft', 'published'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

/** `choice`: вибір варіантів відповіді, перевіряється одразу. `situational`: письмова відповідь, її оцінює адмін. */
export const TEST_KINDS = ['choice', 'situational'] as const;
export type TestKind = (typeof TEST_KINDS)[number];

/** Тести `subtopic` живуть усередині підтеми; решта це списки «бази», «буклети» й «AMPS». */
export const TEST_COLLECTIONS = ['subtopic', 'base', 'booklet', 'amps'] as const;
export type TestCollection = (typeof TEST_COLLECTIONS)[number];

/** Адмінський розділ (ключ меню), що керує кожною колекцією тестів. */
export const COLLECTION_SECTIONS: Record<TestCollection, string> = {
  subtopic: 'subjects',
  base: 'bases',
  booklet: 'booklets',
  amps: 'amps',
};

export const MATERIAL_KINDS = ['video', 'document'] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];

/** `chat`: картинка, надіслана в чаті підтримки (завантажити може будь-який користувач, що увійшов). */
export const FILE_PURPOSES = [
  'avatar',
  'image',
  'video',
  'document',
  'chat',
  'site-image',
  'site-video',
] as const;
export type FilePurpose = (typeof FILE_PURPOSES)[number];

const MB = 1024 * 1024;

/** Правила завантаження за призначенням. Їх читають і api, і web, тож форма може попередити до завантаження. */
export const UPLOADS = {
  avatar: { maxBytes: 5 * MB, mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
  image: { maxBytes: 10 * MB, mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
  chat: { maxBytes: 10 * MB, mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
  video: { maxBytes: 1024 * MB, mimeTypes: ['video/mp4', 'video/webm', 'video/quicktime'] },
  document: {
    maxBytes: 50 * MB,
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
  },
  'site-image': {
    maxBytes: 10 * MB,
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  },
  'site-video': { maxBytes: 1024 * MB, mimeTypes: ['video/mp4', 'video/webm', 'video/quicktime'] },
} as const satisfies Record<FilePurpose, { maxBytes: number; mimeTypes: readonly string[] }>;

/**
 * Відеолекції лежать у Bunny Stream (див. modules/videos в api). uploading: браузер ще шле файл;
 * processing: Bunny готує якості; ready: можна дивитись; failed: щось зламалось, відео треба
 * завантажити знову.
 */
export const VIDEO_STATUSES = ['uploading', 'processing', 'ready', 'failed'] as const;
export type VideoStatus = (typeof VIDEO_STATUSES)[number];

/** Що адмін може відправити в Bunny Stream. Браузер шле це одразу туди, не через api. */
export const VIDEO_UPLOAD = {
  maxBytes: 8 * 1024 * MB,
  mimeTypes: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  extensions: ['.mp4', '.mov', '.webm', '.mkv'],
} as const;

export const ATTEMPT_STATUSES = ['in_progress', 'completed', 'pending_review', 'reviewed'] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

export const TESTS = {
  MIN_OPTIONS: 2,
  MAX_OPTIONS: 10,
  /** Літери варіантів: перший варіант A, другий B... */
  LETTERS: 'ABCDEFGHIJ',
  TITLE_MAX_LENGTH: 200,
  BODY_MAX_LENGTH: 5000,
  ANSWER_MAX_LENGTH: 10000,
} as const;
