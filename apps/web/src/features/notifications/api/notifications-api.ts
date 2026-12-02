import type {
  NotificationBroadcast,
  NotificationItem,
  NotificationSummary,
  SendBroadcastInput,
} from '@formula/shared';

import { apiFetch, apiFetchPage } from '@/lib/api-client';

/** Сповіщення користувача, що увійшов, плюс розсилки новин від адмінів (розділ `news`). */
export const notificationsApi = {
  /** Нові першими; `unreadOnly` просить в api лише непрочитані. */
  list: ({ page, limit, unreadOnly }: { page: number; limit: number; unreadOnly: boolean }) =>
    apiFetchPage<NotificationItem>(
      `/notifications?page=${page}&limit=${limit}${unreadOnly ? '&unread=true' : ''}`,
    ),

  summary: () => apiFetch<NotificationSummary>('/notifications/summary'),

  markRead: (id: string) =>
    apiFetch<NotificationItem>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    }),

  markAllRead: () => apiFetch<{ unread: number }>('/notifications/read-all', { method: 'POST' }),

  sendNews: (input: SendBroadcastInput) =>
    apiFetch<NotificationBroadcast>('/admin/news', { method: 'POST', body: input }),

  newsHistory: (page: number, limit: number) =>
    apiFetchPage<NotificationBroadcast>(`/admin/news?page=${page}&limit=${limit}`),
};
