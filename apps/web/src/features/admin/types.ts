import type { ContentStatus } from '@formula/shared';

export type { ContentStatus };

// ---- Чернетка конструктора питань (лише на клієнті) ----

/** Варіант відповіді під час редагування. Літери беруться з позиції, тож тут не зберігаються. */
export interface DraftOption {
  /** Стабільний React key: збережений id для збережених варіантів, згенерований для нових. */
  key: string;
  /** Id збереженого варіанта. Немає до першого збереження; якщо його надсилати, історія спроб лишається цілою. */
  id?: string;
  body: string;
  imageFileId: string | null;
  explanation: string;
  isCorrect: boolean;
}

export interface DraftQuestion {
  key: string;
  id?: string;
  body: string;
  imageFileId: string | null;
  /** Тести з вибором: показується разом із результатом. Ситуаційні тести: еталонна відповідь. */
  explanation: string;
  /** Лише для ситуаційних тестів. */
  maxScore: number;
  options: DraftOption[];
}

/** Поля форми тесту (усе, крім питань). Усі значення це сирі рядки з полів вводу. */
export interface TestSettingsDraft {
  title: string;
  isFree: boolean;
  description: string;
  timeLimitEnabled: boolean;
  /** Хвилини в тому вигляді, як їх ввели, наприклад "30" або "1,5". */
  timeLimitMinutes: string;
  category: string;
  year: string;
  specialty: string;
  topic: string;
  examDay: string;
}

/** Одна річ, яку треба виправити, щоб тест можна було опублікувати. */
export interface ValidationProblem {
  /** Стабільний id для React key. */
  id: string;
  message: string;
  /** Ключ питання, до якого належить проблема, щоб підказка могла прокрутити до нього. */
  questionKey?: string;
  /** Api не збереже тест, поки це хибне (порожній текст питання, порожній варіант...). */
  blocksSave: boolean;
}
