import type { StudentListQuery, TestCollection } from '@formula/shared';
import type { QueryClient, QueryKey } from '@tanstack/react-query';

import { ApiClientError } from '@/lib/api-client';

import type { ReviewQueueStatus } from '../api/reviews-api';

/** Ключі запитів адмінського конструктора контенту. Усі починаються з `admin`, щоб не конфліктувати. */
export const adminKeys = {
  subjects: ['admin', 'subjects'] as const,
  subject: (id: string) => ['admin', 'subject', id] as const,
  subtopic: (id: string) => ['admin', 'subtopic', id] as const,
  /** Тести однієї колекції, за потреби звужені до однієї підтеми. */
  tests: (collection: TestCollection, subtopicId?: string) =>
    ['admin', 'tests', collection, subtopicId ?? 'all'] as const,
  test: (id: string) => ['admin', 'test', id] as const,
  reviews: (status: ReviewQueueStatus) => ['admin', 'reviews', status] as const,
  reviewsAll: ['admin', 'reviews'] as const,
  review: (attemptId: string) => ['admin', 'review', attemptId] as const,
  /** Усі сторінки й фільтри списку студентів. */
  studentsAll: ['admin', 'students'] as const,
  students: (query: StudentListQuery) => ['admin', 'students', 'list', query] as const,
  student: (id: string) => ['admin', 'student', id] as const,
  studentAttempts: (id: string) => ['admin', 'student', id, 'attempts'] as const,
  catalogSubtopics: ['admin', 'catalog-subtopics'] as const,
  access: (userId: string) => ['admin', 'access', userId] as const,
  subjectAccess: (userId: string) => ['admin', 'subject-access', userId] as const,
};

/**
 * Адмінські дані редагують люди, тому їх завжди перевіряємо заново при монтуванні (`staleTime: 0`).
 * Відповідь 4xx (не знайдено, немає прав) не зміниться від повторного запиту, тож повторюємо лише
 * при помилках мережі й сервера.
 */
export const adminQueryOptions = {
  staleTime: 0,
  retry: (failureCount: number, error: unknown) =>
    !(error instanceof ApiClientError && error.statusCode >= 400 && error.statusCode < 500) &&
    failureCount < 1,
} as const;

/**
 * Те саме для редакторів, що один раз копіюють завантажені дані у власний стан форми. Скидання кешу
 * при закритті сторінки дає змогу наступному візиту почати зі свіжих даних, а не зі старої копії.
 */
export const editorQueryOptions = { ...adminQueryOptions, gcTime: 0 } as const;

/** Запити, що показують кількості чи списки контенту; будь-яка зміна контенту може їх застарити. */
const CONTENT_SCOPES = new Set(['subjects', 'subject', 'subtopic', 'tests']);

/**
 * Позначає запити контенту застарілими після зміни, щоб усі списки й дерева показували свіжі кількості.
 * `except` не дає перезапитуватись сторінці, яку видаляють (вона відповіла б 404, поки браузер
 * переходить далі).
 */
export function invalidateContent(queryClient: QueryClient, except?: QueryKey): Promise<void> {
  return queryClient.invalidateQueries({
    predicate: (query) => {
      const [root, scope, id] = query.queryKey;
      if (root !== 'admin' || typeof scope !== 'string' || !CONTENT_SCOPES.has(scope)) return false;
      return !(except && except[1] === scope && except[2] === id);
    },
  });
}

/** Після зміни доступів чи імені студента: його сторінка й усі списки застарівають. */
export function invalidateStudent(queryClient: QueryClient, userId: string): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: adminKeys.student(userId) }),
    queryClient.invalidateQueries({ queryKey: adminKeys.studentsAll }),
  ]).then(() => undefined);
}
