import type { StudentTestSummary, TestCollection } from '@formula/shared';

/** Те, що екран передає діалогу старту, коли студент хоче пройти тест. */
export interface StartTestRequest {
  testId: string;
  /** Тест у тому вигляді, як його знає список: діалог відкривається одразу, а незавершена спроба продовжується без питань. */
  summary?: StudentTestSummary;
  /** Сторінка, на яку веде результат. За замовчуванням та, на якій зараз студент. */
  from?: string;
}

/** Колекції, що показуються пласкими списками (бази, буклети, AMPS). Тести підтем живуть усередині своєї підтеми. */
export type ListedCollection = Exclude<TestCollection, 'subtopic'>;

export type SubtopicTab = 'materials' | 'tests' | 'additional';

/** Фільтри, які може пропонувати список колекції. */
export type TestFilterField = 'category' | 'topic' | 'year' | 'specialty' | 'day';

/** Вибрані значення фільтрів списку. `undefined` означає "усі". */
export interface TestFilterValues {
  category?: string;
  year?: number;
  specialty?: string;
  topic?: string;
  day?: number;
}

/** Візуальний стан одного питання на мапі відповідей. */
export type AnswerState = 'correct' | 'wrong' | 'partial' | 'skipped' | 'pending';

/** Звідки студент почав і куди має повертати сторінка результату. */
export interface BackTarget {
  href: string;
  label: string;
}
