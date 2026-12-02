import type { AttemptSummary, ResultQuestion, StudentTestSummary } from '@formula/shared';

import type { AnswerState } from '../types';

export type TestPhase = 'new' | 'in_progress' | 'finished';

export interface TestState {
  phase: TestPhase;
  /** Незавершена спроба, яку можна продовжити, якщо вона є. */
  openAttemptId: string | null;
  /** Найновіша завершена спроба, відома зі зведення. */
  lastFinished: AttemptSummary | null;
  /** Найновіша спроба незавершена, а старіші завершені є, тож останній результат знає лише історія. */
  needsHistory: boolean;
}

/** Що студент може робити з тестом, виходячи зі зведення, яке api надсилає з кожним списком. */
export function getTestState(test: StudentTestSummary): TestState {
  const last = test.lastAttempt;
  const open = last?.status === 'in_progress' ? last : null;
  const lastFinished = last && !open ? last : null;

  return {
    phase: open ? 'in_progress' : lastFinished ? 'finished' : 'new',
    openAttemptId: open?.id ?? null,
    lastFinished,
    needsHistory: open !== null && test.attemptCount > 0,
  };
}

/** Найновіша завершена спроба в історії (api віддає її з новими першими). */
export function findLastFinished(
  history: readonly AttemptSummary[] | undefined,
): AttemptSummary | null {
  return history?.find((attempt) => attempt.status !== 'in_progress') ?? null;
}

/** Неправильні відповіді оціненої спроби з вибором (порожні рахуються неправильними). `null`, коли невідомо. */
export function countMistakes(attempt: AttemptSummary | null): number | null {
  if (attempt?.status !== 'completed') return null;
  if (attempt.correctCount === null || attempt.totalCount === null) return null;
  return Math.max(0, attempt.totalCount - attempt.correctCount);
}

/** Стан одного питання в результаті з вибором. */
export function getChoiceState(question: ResultQuestion): AnswerState {
  if (!question.answered) return 'skipped';
  return question.isCorrect ? 'correct' : 'wrong';
}

/** Стан одного питання ситуаційного результату: чекає перевірки або оцінене балами. */
export function getSituationalState(question: ResultQuestion): AnswerState {
  if (!question.answered) return 'skipped';
  if (question.score === null) return 'pending';
  if (question.score >= question.maxScore) return 'correct';
  return question.score <= 0 ? 'wrong' : 'partial';
}
