import type { AttemptStatus, TestCollection, TestKind } from '../constants/content.js';
import type { MessengerBot } from '../constants/index.js';
import type { AuthUser } from '../schemas/auth.js';
import type { ProfileMessenger } from '../schemas/profile.js';
import type { SubjectGrant, SubtopicGrant } from './content.js';
import type { ProgressSummary } from './progress.js';
import type { PresenceSession, UserPresence } from './presence.js';

/** Бот-месенджер, підключений студентом (адмін бачить, чи він працює і хто це). */
export interface StudentBotInfo {
  provider: MessengerBot;
  /** Номер телефону в боті ще не надіслано, тому нічого не надсилається. */
  awaitingPhone: boolean;
  username: string | null;
  /** Номер, яким поділилися в боті, до того `null`. */
  phone: string | null;
  notificationsEnabled: boolean;
}

/** Що студент розповів про себе (підписи, готові до показу). */
export interface StudentProfileInfo {
  /** `+380 98 938 55 85` або `null`. */
  phone: string | null;
  messengers: ProfileMessenger[];
  bots: StudentBotInfo[];
  statusCode: string | null;
  statusLabel: string | null;
  goalCode: string | null;
  goalLabel: string | null;
  institutionKind: 'university' | 'other' | null;
  institutionName: string | null;
  onboardingCompleted: boolean;
}

/** Числа, що показуються біля студента в списку адмінки. */
export interface StudentListStats {
  /** Тести, завершені принаймні раз. */
  testsPassed: number;
  /** Середнє з найкращих результатів по кожному тесту з оцінкою, 0-100. */
  averagePercent: number | null;
  subjectGrants: number;
  subtopicGrants: number;
}

/** Рядок списку "Студенти" в адмінці. */
export interface StudentListItem extends AuthUser {
  presence: UserPresence;
  profile: StudentProfileInfo;
  stats: StudentListStats;
  lastLoginAt: string | null;
  /** Зареєструвався або прив'язав акаунт через Google. */
  googleLinked: boolean;
}

/** Сторінка студента в адмінці. */
export interface StudentDetail extends StudentListItem {
  progress: ProgressSummary;
  subjectGrants: SubjectGrant[];
  subtopicGrants: SubtopicGrant[];
  /** Найновіші сесії першими (див. `StudentPresenceHistory`). */
  sessions: PresenceSession[];
  activeDaysLast30: number;
}

/** Одна спроба студента в тому вигляді, як її бачить адмін. */
export interface StudentAttemptItem {
  id: string;
  status: AttemptStatus;
  startedAt: string;
  finishedAt: string | null;
  score: number | null;
  maxScore: number | null;
  percent: number | null;
  test: {
    id: string;
    title: string;
    kind: TestKind;
    collection: TestCollection;
    subtopicId: string | null;
    subtopicTitle: string | null;
    subjectTitle: string | null;
  };
}

/** Параметри запиту списку "Студенти" в адмінці. */
export interface StudentListQuery {
  page?: number;
  limit?: number;
  /** Шукає за ім'ям, прізвищем або email. */
  q?: string;
  /** Лише студенти, які зараз онлайн. */
  online?: boolean;
  sort?: 'newest' | 'name' | 'lastSeen';
}
