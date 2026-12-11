import type {
  AdminTest,
  ContentStatus,
  QuestionInput,
  TestCollection,
  TestKind,
  TestSummary,
} from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

export interface CreateTestInput {
  kind: TestKind;
  collection: TestCollection;
  /** Обов'язкове для колекції `subtopic`, заборонене для решти. */
  subtopicId?: string;
  title: string;
  description?: string | null;
  category?: string | null;
  year?: number | null;
  specialty?: string | null;
  topic?: string | null;
  examDay?: number | null;
  /** Загальний час на весь тест, у секундах (від 10 до 86400). */
  timeLimitSeconds?: number | null;
}

export interface UpdateTestInput {
  /** Лише поки в тесті немає питань (інакше api відповідає 409). */
  kind?: TestKind;
  title?: string;
  description?: string | null;
  category?: string | null;
  year?: number | null;
  specialty?: string | null;
  topic?: string | null;
  examDay?: number | null;
  status?: ContentStatus;
  timeLimitSeconds?: number | null;
  isFree?: boolean;
}

/**
 * Тести всіх колекцій (тести підтем, бази, буклети, AMPS). Api перевіряє секцію
 * колекції при кожному виклику.
 */
export const testsAdminApi = {
  list: (collection: TestCollection, subtopicId?: string) => {
    const query = new URLSearchParams({ collection });
    if (subtopicId) query.set('subtopicId', subtopicId);
    return apiFetch<TestSummary[]>(`/admin/tests?${query.toString()}`);
  },
  get: (id: string) => apiFetch<AdminTest>(`/admin/tests/${id}`),
  create: (input: CreateTestInput) =>
    apiFetch<AdminTest>('/admin/tests', { method: 'POST', body: input }),
  update: (id: string, patch: UpdateTestInput) =>
    apiFetch<AdminTest>(`/admin/tests/${id}`, { method: 'PATCH', body: patch }),
  remove: (id: string) => apiFetch<{ deleted: true }>(`/admin/tests/${id}`, { method: 'DELETE' }),
  /** Замінює всі питання. Id наявних питань і варіантів зберігаються, щоб історія спроб не зникла. */
  saveQuestions: (id: string, questions: QuestionInput[]) =>
    apiFetch<AdminTest>(`/admin/tests/${id}/questions`, { method: 'PUT', body: { questions } }),
};
