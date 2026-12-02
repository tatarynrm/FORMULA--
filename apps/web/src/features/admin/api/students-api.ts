import type {
  StudentAttemptItem,
  StudentDetail,
  StudentListItem,
  StudentListQuery,
} from '@formula/shared';

import { apiFetch, apiFetchPage } from '@/lib/api-client';

export interface StudentNamePatch {
  name?: string;
  surname?: string;
}

/** Api потребує секції `students`: решті воно відповідає 403. */
export const studentsApi = {
  list: ({ page, limit, q, online, sort }: StudentListQuery) => {
    const params = new URLSearchParams();
    if (page) params.set('page', String(page));
    if (limit) params.set('limit', String(limit));
    if (q) params.set('q', q);
    if (online) params.set('online', 'true');
    if (sort) params.set('sort', sort);
    return apiFetchPage<StudentListItem>(`/admin/students?${params.toString()}`);
  },
  get: (id: string) => apiFetch<StudentDetail>(`/admin/students/${id}`),
  /** Найновіші першими. */
  attempts: (id: string, limit = 50) =>
    apiFetch<StudentAttemptItem[]>(`/admin/students/${id}/attempts?limit=${limit}`),
  rename: (id: string, patch: StudentNamePatch) =>
    apiFetch<StudentDetail>(`/admin/students/${id}`, { method: 'PATCH', body: patch }),
  /** Видаляє акаунт разом з усім, чим він володіє (спроби, доступи, файли). */
  remove: (id: string) => apiFetch<unknown>(`/admin/students/${id}`, { method: 'DELETE' }),
};
