import type { CatalogSubtopic, SubjectGrant, SubtopicGrant } from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

/**
 * Що студент може відкрити: цілий предмет (усі підтеми, також додані пізніше) або окремі
 * підтеми. Api потребує секції `students`. Кожен виклик видачі доступу відповідає оновленим
 * списком студента.
 */
export const accessApi = {
  /** Плоский список усіх підтем, для вибору «дати доступ». */
  listSubtopics: () => apiFetch<CatalogSubtopic[]>('/admin/catalog/subtopics'),

  listGrants: (userId: string) => apiFetch<SubtopicGrant[]>(`/admin/students/${userId}/access`),
  revoke: (userId: string, subtopicId: string) =>
    apiFetch<SubtopicGrant[]>(`/admin/students/${userId}/access/${subtopicId}`, {
      method: 'DELETE',
    }),
  /** Робить так, що доступи студента до окремих підтем точно збігаються з `subtopicIds`. */
  setGrants: (userId: string, subtopicIds: string[]) =>
    apiFetch<SubtopicGrant[]>(`/admin/students/${userId}/access`, {
      method: 'PUT',
      body: { subtopicIds },
    }),

  listSubjectGrants: (userId: string) =>
    apiFetch<SubjectGrant[]>(`/admin/students/${userId}/subject-access`),
  grantSubject: (userId: string, subjectId: string) =>
    apiFetch<SubjectGrant[]>(`/admin/students/${userId}/subject-access/${subjectId}`, {
      method: 'PUT',
    }),
  revokeSubject: (userId: string, subjectId: string) =>
    apiFetch<SubjectGrant[]>(`/admin/students/${userId}/subject-access/${subjectId}`, {
      method: 'DELETE',
    }),
};
