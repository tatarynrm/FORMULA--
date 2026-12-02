'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import type { ThreadData, ThreadScope } from '../types';
import { mergeThread } from '../utils/thread-cache';
import { retryOnServerError } from './chat-keys';
import { STUDENT_THREAD_SCOPE, useAdminThreadScope } from './thread-scope';

/**
 * Тред області: розмова та її останні повідомлення. Живі події тримають кеш актуальним, поки
 * тред на екрані; (пере)монтування запитує api знову й зливає відповідь з уже завантаженим
 * (старіші сторінки, повідомлення, що ще надсилаються).
 */
export function useThread(scope: ThreadScope) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: scope.queryKey,
    queryFn: async () =>
      mergeThread(
        await scope.endpoints.thread(),
        queryClient.getQueryData<ThreadData>(scope.queryKey),
      ),
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: retryOnServerError,
  });
}

/** Власна розмова студента з командою підтримки. */
export function useStudentThread() {
  return useThread(STUDENT_THREAD_SCOPE);
}

/** Погляд адміна на одну розмову. */
export function useConversationThread(conversationId: string) {
  return useThread(useAdminThreadScope(conversationId));
}
