import type { AdminQuestion, OptionInput, QuestionInput, TestKind } from '@formula/shared';

import type { DraftOption, DraftQuestion } from '../types';

/** Нове питання з вибором починається з такої кількості порожніх варіантів. */
export const DEFAULT_OPTION_COUNT = 4;

let keyCounter = 0;

/** React key для того, що створено в браузері й ще не має збереженого id. */
function newKey(prefix: 'question' | 'option'): string {
  keyCounter += 1;
  return `new-${prefix}-${keyCounter}`;
}

export function blankOption(): DraftOption {
  return { key: newKey('option'), body: '', imageFileId: null, explanation: '', isCorrect: false };
}

export function blankQuestion(kind: TestKind): DraftQuestion {
  return {
    key: newKey('question'),
    body: '',
    imageFileId: null,
    explanation: '',
    maxScore: 1,
    options:
      kind === 'choice' ? Array.from({ length: DEFAULT_OPTION_COUNT }, () => blankOption()) : [],
  };
}

/** Копіює збережені питання в чернетки для редагування. Збережені id слугують і як React key. */
export function toDraft(questions: AdminQuestion[]): DraftQuestion[] {
  return questions.map((question) => ({
    key: question.id,
    id: question.id,
    body: question.body,
    imageFileId: question.imageFileId,
    explanation: question.explanation ?? '',
    maxScore: question.maxScore,
    options: question.options.map((option) => ({
      key: option.id,
      id: option.id,
      body: option.body,
      imageFileId: option.imageFileId,
      explanation: option.explanation ?? '',
      isCorrect: option.isCorrect,
    })),
  }));
}

const emptyToNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

/**
 * Точне тіло `PUT /admin/tests/:id/questions`. Надсилаються лише поля DTO (api відхиляє все інше
 * з 400, наприклад `position` чи `letter`). Id збережених питань і варіантів лишаються,
 * тож редагування тесту ніколи не осиротить відповіді, які студенти вже дали.
 */
export function toQuestionInputs(draft: DraftQuestion[], kind: TestKind): QuestionInput[] {
  return draft.map((question): QuestionInput => {
    const base: QuestionInput = {
      ...(question.id ? { id: question.id } : {}),
      body: question.body.trim(),
      imageFileId: question.imageFileId,
      explanation: emptyToNull(question.explanation),
    };

    if (kind === 'situational') return { ...base, maxScore: question.maxScore };

    return {
      ...base,
      options: question.options.map((option): OptionInput => ({
        ...(option.id ? { id: option.id } : {}),
        body: option.body.trim(),
        imageFileId: option.imageFileId,
        explanation: emptyToNull(option.explanation),
        isCorrect: option.isCorrect,
      })),
    };
  });
}

/**
 * Після збереження api повертає збережені питання в тому порядку, в якому їх надіслали. Тут id,
 * які воно дало новим питанням і варіантам, копіюються в чернетку (React key і текст лишаються
 * як є), щоб наступне збереження оновлювало їх на місці, а не створювало знову.
 */
export function applySavedIds(draft: DraftQuestion[], saved: AdminQuestion[]): DraftQuestion[] {
  const sameShape =
    draft.length === saved.length &&
    draft.every(
      (question, index) => question.options.length === (saved[index]?.options.length ?? -1),
    );
  if (!sameShape) return toDraft(saved);

  return draft.map((question, index) => {
    const stored = saved[index];
    return {
      ...question,
      id: stored?.id ?? question.id,
      options: question.options.map((option, optionIndex) => ({
        ...option,
        id: stored?.options[optionIndex]?.id ?? option.id,
      })),
    };
  });
}

// ---- Редюсер конструктора ----

export type DraftAction =
  | { type: 'add-question'; question: DraftQuestion }
  | { type: 'remove-question'; key: string }
  | { type: 'move-question'; key: string; direction: -1 | 1 }
  | {
      type: 'patch-question';
      key: string;
      patch: Partial<Pick<DraftQuestion, 'body' | 'imageFileId' | 'explanation' | 'maxScore'>>;
    }
  | { type: 'add-option'; questionKey: string; option: DraftOption }
  | { type: 'remove-option'; questionKey: string; optionKey: string }
  | { type: 'move-option'; questionKey: string; optionKey: string; direction: -1 | 1 }
  | {
      type: 'patch-option';
      questionKey: string;
      optionKey: string;
      patch: Partial<Pick<DraftOption, 'body' | 'imageFileId' | 'explanation' | 'isCorrect'>>;
    }
  | { type: 'replace'; questions: DraftQuestion[] };

function move<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  const item = items[index];
  const other = items[target];
  if (item === undefined || other === undefined) return items;

  const next = [...items];
  next[index] = other;
  next[target] = item;
  return next;
}

function updateQuestion(
  questions: DraftQuestion[],
  key: string,
  update: (question: DraftQuestion) => DraftQuestion,
): DraftQuestion[] {
  return questions.map((question) => (question.key === key ? update(question) : question));
}

/** Чисті переходи стану конструктора питань. Незачеплені питання зберігають ідентичність (мемоїзовані картки). */
export function draftReducer(questions: DraftQuestion[], action: DraftAction): DraftQuestion[] {
  switch (action.type) {
    case 'add-question':
      return [...questions, action.question];
    case 'remove-question':
      return questions.filter((question) => question.key !== action.key);
    case 'move-question':
      return move(
        questions,
        questions.findIndex((question) => question.key === action.key),
        action.direction,
      );
    case 'patch-question':
      return updateQuestion(questions, action.key, (question) => ({
        ...question,
        ...action.patch,
      }));
    case 'add-option':
      return updateQuestion(questions, action.questionKey, (question) => ({
        ...question,
        options: [...question.options, action.option],
      }));
    case 'remove-option':
      return updateQuestion(questions, action.questionKey, (question) => ({
        ...question,
        options: question.options.filter((option) => option.key !== action.optionKey),
      }));
    case 'move-option':
      return updateQuestion(questions, action.questionKey, (question) => ({
        ...question,
        options: move(
          question.options,
          question.options.findIndex((option) => option.key === action.optionKey),
          action.direction,
        ),
      }));
    case 'patch-option':
      return updateQuestion(questions, action.questionKey, (question) => ({
        ...question,
        options: question.options.map((option) =>
          option.key === action.optionKey ? { ...option, ...action.patch } : option,
        ),
      }));
    case 'replace':
      return action.questions;
  }
}
