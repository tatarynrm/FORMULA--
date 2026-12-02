import type { NotificationItem, NotificationSummary, PaginationMeta } from '@formula/shared';
import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import { ApiClientError } from '@/lib/api-client';

export interface NotificationPage {
  items: NotificationItem[];
  meta: PaginationMeta;
}

export type NotificationListData = InfiniteData<NotificationPage, number>;

export const notificationKeys = {
  all: ['notifications'] as const,
  /** Префікс усіх списків (повна стрічка й лише непрочитані). */
  lists: ['notifications', 'list'] as const,
  /** Один нескінченний список на фільтр; дзвіночок показує початок повного. */
  list: (unreadOnly: boolean, pageSize?: number) =>
    ['notifications', 'list', { unread: unreadOnly, pageSize: pageSize ?? null }] as const,
  summary: ['notifications', 'summary'] as const,
  /** Історія новин для адмінів (`/admin/news`). */
  news: ['admin', 'news'] as const,
};

/** Відповідь 4xx не зміниться від повторного запиту; повторювати варто лише мережеві й серверні помилки. */
export function retryOnServerError(failureCount: number, error: unknown): boolean {
  const clientError =
    error instanceof ApiClientError && error.statusCode >= 400 && error.statusCode < 500;
  return !clientError && failureCount < 1;
}

/** Оновлює кількість непрочитаних у закешованому зведенні (нічого не робить, якщо зведення не вантажилось). */
export function setUnreadCount(
  queryClient: QueryClient,
  update: number | ((current: number) => number),
): void {
  queryClient.setQueryData<NotificationSummary>(notificationKeys.summary, (old) => {
    if (!old) return old;
    const unread = typeof update === 'function' ? update(old.unread) : update;
    return { ...old, unread: Math.max(0, unread) };
  });
}

/**
 * Переписує кожен закешований список через `update(data, unreadOnly)`. Чіпає лише завантажені
 * списки: список, який ніколи не відкривали, при відкритті візьме свіжі дані.
 */
export function updateLists(
  queryClient: QueryClient,
  update: (data: NotificationListData, unreadOnly: boolean) => NotificationListData,
): void {
  for (const query of queryClient.getQueryCache().findAll({ queryKey: notificationKeys.lists })) {
    const filter = query.queryKey[2] as { unread: boolean } | undefined;
    queryClient.setQueryData<NotificationListData>(query.queryKey, (old) =>
      old ? update(old, filter?.unread === true) : old,
    );
  }
}

/**
 * Applies `patch` to every cached notification. An item that became read leaves the unread-only
 * list, so the «Непрочитані» filter stays true to its name without a refetch.
 */
export function patchNotifications(
  queryClient: QueryClient,
  patch: (item: NotificationItem) => NotificationItem,
): void {
  updateLists(queryClient, (data, unreadOnly) => ({
    ...data,
    pages: data.pages.map((page) => {
      const items = page.items.map(patch);
      return unreadOnly
        ? { ...page, items: items.filter((item) => item.readAt === null) }
        : { ...page, items };
    }),
  }));
}

export function findCachedNotification(
  queryClient: QueryClient,
  id: string,
): NotificationItem | undefined {
  for (const query of queryClient.getQueryCache().findAll({ queryKey: notificationKeys.lists })) {
    const data = query.state.data as NotificationListData | undefined;
    const found = data?.pages.flatMap((page) => page.items).find((item) => item.id === id);
    if (found) return found;
  }
  return undefined;
}

/** Позначає списки, зведення й історію новин застарілими. */
export function invalidateNotifications(queryClient: QueryClient): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
    queryClient.invalidateQueries({ queryKey: notificationKeys.news }),
  ]).then(() => undefined);
}
