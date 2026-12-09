import type {
  SaveTelegramCourseInput,
  TelegramCourse,
  TelegramLeadPage,
  TelegramLeadStatus,
} from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

export const telegramAdminApi = {
  courses: () => apiFetch<TelegramCourse[]>('/admin/telegram/courses'),
  createCourse: (input: SaveTelegramCourseInput) =>
    apiFetch<TelegramCourse>('/admin/telegram/courses', { method: 'POST', body: input }),
  updateCourse: (id: string, input: SaveTelegramCourseInput) =>
    apiFetch<TelegramCourse>(`/admin/telegram/courses/${id}`, { method: 'PUT', body: input }),
  deleteCourse: (id: string) =>
    apiFetch<{ deleted: true }>(`/admin/telegram/courses/${id}`, { method: 'DELETE' }),
  leads: () => apiFetch<TelegramLeadPage>('/admin/telegram/leads'),
  updateLead: (
    id: string,
    input: { status: TelegramLeadStatus; internalNote: string; reply?: string },
  ) => apiFetch<{ updated: true }>(`/admin/telegram/leads/${id}`, { method: 'PUT', body: input }),
};
