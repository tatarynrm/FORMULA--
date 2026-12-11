import type {
  AttemptStatus,
  ContentStatus,
  TestCollection,
  TestKind,
} from '../constants/content.js';
import type { AttemptMode } from '../constants/study.js';

// ---- Для адмінки ----

export interface TestSummary {
  id: string;
  kind: TestKind;
  collection: TestCollection;
  subtopicId: string | null;
  title: string;
  description: string | null;
  category: string | null;
  year: number | null;
  specialty: string | null;
  /** Бази: тема всередині предмета (`category`). */
  topic: string | null;
  /** Буклети й AMPS: "день 1", "день 2". */
  examDay: number | null;
  status: ContentStatus;
  timeLimitSeconds: number | null;
  /** Доступний усім, навіть якщо інші частини теми платні. */
  isFree: boolean;
  questionCount: number;
  sortOrder: number;
  updatedAt: string;
}

export interface AdminOption {
  id: string;
  letter: string;
  body: string;
  imageFileId: string | null;
  explanation: string | null;
  isCorrect: boolean;
}

export interface AdminQuestion {
  id: string;
  position: number;
  body: string;
  imageFileId: string | null;
  explanation: string | null;
  maxScore: number;
  options: AdminOption[];
}

export interface AdminTest extends TestSummary {
  questions: AdminQuestion[];
}

/** Id зберігаються для питань і варіантів, що вже існують, щоб історія спроб пережила редагування. */
export interface QuestionInput {
  id?: string;
  body: string;
  imageFileId?: string | null;
  explanation?: string | null;
  maxScore?: number;
  options?: OptionInput[];
}

export interface OptionInput {
  id?: string;
  body: string;
  imageFileId?: string | null;
  explanation?: string | null;
  isCorrect: boolean;
}

// ---- Для студента ----

export interface AttemptSummary {
  id: string;
  testId: string;
  status: AttemptStatus;
  mode: AttemptMode;
  startedAt: string;
  finishedAt: string | null;
  timed: boolean;
  explanationsEnabled: boolean;
  score: number | null;
  maxScore: number | null;
  correctCount: number | null;
  totalCount: number | null;
  /** 0-100, лише для спроб з оцінкою. */
  percent: number | null;
}

export interface StudentTestSummary {
  id: string;
  kind: TestKind;
  collection: TestCollection;
  /** Підтема тесту підтеми (щоб у списках було видно, де він розташований). `null` для баз, буклетів, AMPS. */
  subtopicId: string | null;
  subtopicTitle: string | null;
  title: string;
  description: string | null;
  category: string | null;
  year: number | null;
  specialty: string | null;
  topic: string | null;
  examDay: number | null;
  timeLimitSeconds: number | null;
  isFree: boolean;
  questionCount: number;
  isFavorite: boolean;
  attemptCount: number;
  bestPercent: number | null;
  lastAttempt: AttemptSummary | null;
}

export interface TestFilterOptions {
  categories: string[];
  years: number[];
  specialties: string[];
  /** Теми базових тестів (вибраного предмета, якщо його вибрано). */
  topics: string[];
  days: number[];
}

export interface StudentOption {
  id: string;
  letter: string;
  body: string;
  imageFileId: string | null;
}

/** Питання в тому вигляді, як його показують під час спроби: правильних відповідей тут ніколи немає. */
export interface StudentQuestion {
  id: string;
  position: number;
  body: string;
  imageFileId: string | null;
  /** Правильних варіантів більше одного, тому інтерфейс показує чекбокси замість радіокнопок. */
  multiple: boolean;
  options: StudentOption[];
}

export interface SavedAnswer {
  questionId: string;
  optionIds: string[];
  textAnswer: string | null;
  /** Режим пояснень: відгук на вже відповідене питання (відповіді там остаточні). */
  feedback: AnswerFeedback | null;
}

/** Тест, до якого належить спроба, з підтемою, куди повернутися. */
export interface AttemptTestInfo {
  id: string;
  title: string;
  kind: TestKind;
  collection: TestCollection;
  subtopicId: string | null;
  subtopicTitle: string | null;
}

export interface AttemptSession {
  attempt: AttemptSummary;
  test: AttemptTestInfo;
  /** Коли закінчується спроба з таймером (ISO). `null`, якщо студент вибрав без ліміту. */
  deadlineAt: string | null;
  /** Серверний час (ISO) на момент надсилання: таймер зворотного відліку бере його, щоб не залежати від неправильного годинника на пристрої. */
  serverNow: string;
  questions: StudentQuestion[];
  answers: SavedAnswer[];
  /** Питання, позначені прапорцем у цій спробі. */
  flaggedIds: string[];
}

/** Повертається одразу після відповіді, якщо студент увімкнув пояснення. */
export interface AnswerFeedback {
  isCorrect: boolean;
  correctOptionIds: string[];
  explanation: string | null;
  optionExplanations: Record<string, string>;
}

export interface SaveAnswerResult {
  saved: true;
  feedback: AnswerFeedback | null;
}

export interface ResultOption extends StudentOption {
  isCorrect: boolean;
  explanation: string | null;
  selected: boolean;
}

export interface ResultQuestion {
  id: string;
  position: number;
  body: string;
  imageFileId: string | null;
  explanation: string | null;
  answered: boolean;
  /** Питання з вибором. `null` для ситуаційних. */
  isCorrect: boolean | null;
  options: ResultOption[];
  /** Ситуаційні питання. */
  textAnswer: string | null;
  score: number | null;
  maxScore: number;
  reviewerComment: string | null;
}

export interface AttemptResult {
  attempt: AttemptSummary;
  test: AttemptTestInfo;
  questions: ResultQuestion[];
}

// ---- Перевірки (ситуаційні тести) ----

export interface ReviewListItem {
  attemptId: string;
  studentName: string;
  studentEmail: string;
  testTitle: string;
  /** Де розташований тест, щоб ситуаційні тести різних підтем можна було розрізнити. `null` для AMPS тощо. */
  subtopicTitle: string | null;
  topicTitle: string | null;
  subjectTitle: string | null;
  finishedAt: string;
  status: AttemptStatus;
}

export interface ReviewGradeInput {
  questionId: string;
  score: number;
  comment?: string | null;
}

export interface ReviewDetail extends AttemptResult {
  studentName: string;
  studentEmail: string;
  subtopicTitle: string | null;
  topicTitle: string | null;
  subjectTitle: string | null;
}
