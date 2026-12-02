import type { StudentSubject, StudentSubtopic } from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

export const catalogApi = {
  subject: (id: string) => apiFetch<StudentSubject>(`/catalog/subjects/${id}`),
  /** Опис і матеріали порожні, поки студент не має доступу до підтеми. */
  subtopic: (id: string) => apiFetch<StudentSubtopic>(`/catalog/subtopics/${id}`),
};
