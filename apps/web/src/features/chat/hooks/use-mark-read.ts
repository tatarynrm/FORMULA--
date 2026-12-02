'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { notificationKeys } from '@/features/notifications/hooks/query-keys';

import type { ThreadData, ThreadScope } from '../types';
import { patchConversation } from '../utils/conversation-cache';
import { markRead, unreadCount } from '../utils/thread-cache';

/** Коротка пауза, щоб пачка вхідних повідомлень підтверджувалась одним запитом. */
const DEBOUNCE_MS = 400;

const otherSide = (scope: ThreadScope) => (scope.side === 'student' ? 'support' : 'student');

/**
 * Повідомляє api, що повідомлення іншої сторони прочитано: коли тред на екрані, вкладка видима,
 * вікно має фокус і є щось непрочитане. Спрацьовує знову, коли вікно отримує фокус або приходить
 * нове повідомлення.
 */
export function useMarkRead(scope: ThreadScope, data: ThreadData | undefined): void {
  const queryClient = useQueryClient();
  const inFlight = useRef(false);
  const unread = data ? unreadCount(data, otherSide(scope)) : 0;
  // Id найновішого непрочитаного повідомлення: нове надходження заново запускає ефект, навіть коли
  // кількість та сама (одне прочитали деінде, а інше прийшло).
  const newestUnreadId = data?.messages.findLast(
    (message) => message.senderRole === otherSide(scope) && message.readAt === null,
  )?.id;

  useEffect(() => {
    if (unread === 0) return;
    let timer: number | null = null;

    const acknowledge = async () => {
      if (inFlight.current) return;
      inFlight.current = true;
      try {
        const { readAt } = await scope.endpoints.markRead();
        const role = otherSide(scope);
        queryClient.setQueryData<ThreadData>(scope.queryKey, (current) =>
          current
            ? {
                ...markRead(current, role, readAt),
                conversation: { ...current.conversation, unreadCount: 0 },
              }
            : current,
        );
        const conversationId = queryClient.getQueryData<ThreadData>(scope.queryKey)?.conversation
          .id;
        if (conversationId) {
          patchConversation(queryClient, conversationId, (conversation) => ({
            ...conversation,
            unreadCount: 0,
          }));
        }
        // The counter in the menu next to «Підтримка» counts these messages.
        void queryClient.invalidateQueries({ queryKey: notificationKeys.summary });
      } catch {
        // Не підтверджено: наступний фокус чи повідомлення спробує ще раз.
      } finally {
        inFlight.current = false;
      }
    };

    const attempt = () => {
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => void acknowledge(), DEBOUNCE_MS);
    };

    attempt();
    window.addEventListener('focus', attempt);
    document.addEventListener('visibilitychange', attempt);
    return () => {
      window.removeEventListener('focus', attempt);
      document.removeEventListener('visibilitychange', attempt);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [unread, newestUnreadId, scope, queryClient]);
}
