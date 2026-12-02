'use client';

import { NOTIFICATIONS, type NotificationSummary } from '@formula/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';

import {
  useRealtimeConnected,
  useRealtimeEvent,
} from '@/features/realtime/hooks/use-realtime-event';

import { notificationsApi } from '../api/notifications-api';
import {
  findCachedNotification,
  invalidateNotifications,
  notificationKeys,
  patchNotifications,
  retryOnServerError,
  setUnreadCount,
  updateLists,
} from './query-keys';

/** Живий потік зазвичай тримає цифри свіжими; це запасний варіант, коли він не працює. */
const SUMMARY_REFRESH_MS = 60_000;

/** Кількість непрочитаних і, для адмінів, черги, які вони можуть обробляти. */
export function useNotificationSummary() {
  return useQuery({
    queryKey: notificationKeys.summary,
    queryFn: notificationsApi.summary,
    refetchInterval: SUMMARY_REFRESH_MS,
    staleTime: 30_000,
    retry: retryOnServerError,
  });
}

interface NotificationsListOptions {
  /** Лише непрочитані (фільтрує api; цей список має власний кеш). */
  unreadOnly?: boolean;
  /** Не більше стількох елементів (дзвіночок показує початок списку). */
  limit?: number;
  enabled?: boolean;
}

/** Стрічка, нові першими, сторінка за сторінкою. Дзвіночок і сторінка стрічки ділять кеш на кожен фільтр. */
export function useNotificationsList({
  unreadOnly = false,
  limit,
  enabled = true,
}: NotificationsListOptions = {}) {
  const query = useInfiniteQuery({
    queryKey: notificationKeys.list(unreadOnly, limit),
    queryFn: ({ pageParam }) =>
      notificationsApi.list({
        page: pageParam,
        limit: limit ?? NOTIFICATIONS.PAGE_SIZE,
        unreadOnly,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    enabled,
    staleTime: 30_000,
    retry: retryOnServerError,
  });

  const items = useMemo(() => {
    return query.data?.pages.flatMap((page) => page.items) ?? [];
  }, [query.data]);

  return {
    items,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
  };
}

/** Позначає одне сповіщення прочитаним. Рядок і значок оновлюються відразу; при помилці обидва перезавантажуються. */
export function useMarkRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onMutate: (id) => {
      const current = findCachedNotification(queryClient, id);
      if (!current || current.readAt !== null) return;
      const readAt = new Date().toISOString();
      patchNotifications(queryClient, (item) => (item.id === id ? { ...item, readAt } : item));
      setUnreadCount(queryClient, (unread) => unread - 1);
    },
    onSuccess: (item) =>
      patchNotifications(queryClient, (cached) => (cached.id === item.id ? item : cached)),
    onError: () => invalidateNotifications(queryClient),
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: ({ unread }) => {
      const readAt = new Date().toISOString();
      patchNotifications(queryClient, (item) =>
        item.readAt === null ? { ...item, readAt } : item,
      );
      setUnreadCount(queryClient, unread);
    },
  });
}

/**
 * Подає живий потік у кеші: нове сповіщення потрапляє нагору кожного завантаженого списку
 * і виставляє значок, прочитання в іншій вкладці оновлює значок, refresh перезавантажує все.
 * Підключається один раз на рівні кабінету, щоб прихований мобільний і видимий десктопний
 * дзвіночки не повторювали обробку однієї події.
 */
export function useNotificationsRealtime(): void {
  const queryClient = useQueryClient();

  useRealtimeEvent('notification', ({ notification, unread }) => {
    updateLists(queryClient, (data) => {
      if (data.pages.length === 0) return data;
      // api може оновити наявний запис замість додати новий (один запис на чат), тож
      // відомий id піднімається нагору, а не з'являється двічі.
      const known = data.pages.some((page) =>
        page.items.some((item) => item.id === notification.id),
      );
      const pages = data.pages.map((page) => ({
        ...page,
        items: page.items.filter((item) => item.id !== notification.id),
      }));
      const [first, ...rest] = pages;
      return {
        ...data,
        pages: [
          {
            items: [notification, ...first.items],
            meta: { ...first.meta, total: known ? first.meta.total : first.meta.total + 1 },
          },
          ...rest,
        ],
      };
    });
    queryClient.setQueryData<NotificationSummary>(notificationKeys.summary, (old) =>
      old ? { ...old, unread } : old,
    );
  });

  useRealtimeEvent('notifications.read', ({ unread }) => {
    setUnreadCount(queryClient, unread);
    // Щось прочитали деінде (інша вкладка або сторінка чату); рядки мають за цим піти.
    void queryClient.invalidateQueries({ queryKey: notificationKeys.lists });
  });

  useRealtimeEvent('notifications.refresh', () => {
    void invalidateNotifications(queryClient);
  });

  // Події, надіслані, поки потік не працював, губляться, тому при перепідключенні питаємо api знову.
  const connected = useRealtimeConnected();
  const wasConnected = useRef(connected);
  useEffect(() => {
    if (connected && !wasConnected.current) void invalidateNotifications(queryClient);
    wasConnected.current = connected;
  }, [connected, queryClient]);
}
