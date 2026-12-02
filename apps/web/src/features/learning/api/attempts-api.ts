import type {
  AttemptMode,
  AttemptResult,
  AttemptSession,
  AttemptSummary,
  SaveAnswerResult,
} from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

export interface StartAttemptInput {
  /** `exam` існує лише для буклетів і AMPS. */
  mode?: AttemptMode;
  /** Прийняти ліміт часу, який поставив адмін (api ігнорує, якщо в тесті його немає). */
  timed: boolean;
  /** Показувати фідбек до кожної відповіді одразу після того, як її дали. */
  explanationsEnabled: boolean;
}

/** Питання з вибором шлють `optionIds` (порожній список скидає відповідь), ситуаційні `textAnswer`. */
export interface SaveAnswerInput {
  optionIds?: string[];
  textAnswer?: string | null;
}

export const attemptsApi = {
  /** Починає нову спробу або повертає незавершену (тоді вхідні дані ігноруються). */
  start: (testId: string, input: StartAttemptInput) =>
    apiFetch<AttemptSession>(`/tests/${testId}/attempts`, { method: 'POST', body: input }),
  history: (testId: string) => apiFetch<AttemptSummary[]>(`/tests/${testId}/attempts`),
  /** Відповідає 409 `ATTEMPT_FINISHED`, коли спробу вже завершено. */
  session: (attemptId: string) => apiFetch<AttemptSession>(`/attempts/${attemptId}`),
  /** Відповідає 409 з `ATTEMPT_FINISHED`, `TIME_OVER` або `ANSWER_FINAL`, коли відповідь не можна прийняти. */
  saveAnswer: (attemptId: string, questionId: string, input: SaveAnswerInput) =>
    apiFetch<SaveAnswerResult>(`/attempts/${attemptId}/answers/${questionId}`, {
      method: 'PUT',
      body: input,
    }),
  flag: (attemptId: string, questionId: string, flagged: boolean) =>
    apiFetch<{ flagged: boolean }>(`/attempts/${attemptId}/flags/${questionId}`, {
      method: 'PUT',
      body: { flagged },
    }),
  /** Виходить із запущеного екзамену: спробу видаляють, нічого не зберігається. */
  discard: (attemptId: string) => apiFetch<void>(`/attempts/${attemptId}`, { method: 'DELETE' }),
  finish: (attemptId: string) =>
    apiFetch<AttemptResult>(`/attempts/${attemptId}/finish`, { method: 'POST' }),
  /** Відповідає 409 `CONFLICT`, поки спроба ще триває. */
  result: (attemptId: string) => apiFetch<AttemptResult>(`/attempts/${attemptId}/result`),
};
