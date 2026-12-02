'use client';

import { NOTIFICATIONS, type SendBroadcastInput } from '@formula/shared';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { notificationsApi } from '../api/notifications-api';
import { notificationKeys, retryOnServerError } from './query-keys';

/** Новини, які досі надсилали адміни, нові першими, сторінка за сторінкою. */
export function useNewsHistory() {
  const query = useInfiniteQuery({
    queryKey: notificationKeys.news,
    queryFn: ({ pageParam }) => notificationsApi.newsHistory(pageParam, NOTIFICATIONS.PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    staleTime: 0,
    retry: retryOnServerError,
  });

  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
  };
}

/** Надсилає новину всім студентам; потім історія перевантажується. */
export function useSendNews() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SendBroadcastInput) => notificationsApi.sendNews(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.news }),
  });
}
