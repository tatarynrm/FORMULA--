'use client';

import type { ChatConversation, ChatMessage } from '@formula/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import {
  useRealtimeConnected,
  useRealtimeEvent,
} from '@/features/realtime/hooks/use-realtime-event';

import type { ThreadData, ThreadScope } from '../types';
import { findConversation, upsertConversation } from '../utils/conversation-cache';
import { appendMessage, markRead, setConversation } from '../utils/thread-cache';
import { chatKeys } from './chat-keys';

/** Стрім має бути недоступний стільки часу, перш ніж тред покаже, що перепідключається. */
const RECONNECT_NOTICE_MS = 5000;

/**
 * Застосовує надіслані події до закешованого треду для `scope`: нові повідомлення (без дублів, наш
 * оптимістичний рядок замінюється), підтвердження прочитання і зміни статусу. Після простою стріму
 * тред запитується знову, щоб не пропустити нічого, що надійшло за цей час.
 */
export function useThreadRealtime(scope: ThreadScope): void {
  const queryClient = useQueryClient();
  const patch = (update: (data: ThreadData) => ThreadData) => {
    queryClient.setQueryData<ThreadData>(scope.queryKey, (current) =>
      current ? update(current) : current,
    );
  };

  useRealtimeEvent('chat.message', ({ message, conversation }) => {
    const current = queryClient.getQueryData<ThreadData>(scope.queryKey);
    if (!current) {
      void queryClient.invalidateQueries({ queryKey: scope.queryKey });
      return;
    }
    if (current.conversation.id !== message.conversationId) return;
    patch((data) => setConversation(appendMessage(data, message, scope.side), conversation));
  });

  useRealtimeEvent('chat.read', ({ conversationId, readerRole, readAt }) => {
    patch((data) => {
      if (data.conversation.id !== conversationId) return data;
      // Інша сторона прочитала наші; або ця сторона (інша вкладка, колега) прочитала їхні.
      const role = readerRole === scope.side ? otherRole(scope) : scope.side;
      return markRead(data, role, readAt);
    });
  });

  useRealtimeEvent('chat.conversation', ({ conversation }) => {
    patch((data) =>
      data.conversation.id === conversation.id ? setConversation(data, conversation) : data,
    );
  });

  const connected = useRealtimeConnected();
  const wasConnected = useRef(connected);
  useEffect(() => {
    if (connected && !wasConnected.current) {
      void queryClient.invalidateQueries({ queryKey: scope.queryKey });
    }
    wasConnected.current = connected;
  }, [connected, queryClient, scope.queryKey]);
}

const otherRole = (scope: ThreadScope) => (scope.side === 'student' ? 'support' : 'student');

/** Як змінюється бейдж непрочитаних у рядку від надісланого повідомлення. */
function unreadAfter(
  message: ChatMessage,
  pushed: ChatConversation,
  previous: ChatConversation | undefined,
): number {
  // Повідомлення студента непрочитане для команди, доки адмін не відкриє тред. Надіслана копія
  // може його вже враховувати; якщо ні, рахуємо тут.
  if (message.senderRole === 'student') {
    return Math.max(pushed.unreadCount, (previous?.unreadCount ?? 0) + 1);
  }
  // Відповідь команди не змінює кількість студентських повідомлень, що чекають.
  return previous?.unreadCount ?? pushed.unreadCount;
}

/**
 * Тримає список вхідних адміна живим: нове повідомлення піднімає свою розмову нагору з
 * бейджем непрочитаного, зміна статусу переносить її між "відкриті" і "закриті". Списки також
 * перезапитуються у фоні, тож порядок із сервера зрештою завжди перемагає.
 */
export function useInboxRealtime(): void {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: chatKeys.conversations });

  useRealtimeEvent('chat.message', ({ message, conversation }) => {
    const previous = findConversation(queryClient, conversation.id);
    upsertConversation(
      queryClient,
      { ...conversation, unreadCount: unreadAfter(message, conversation, previous) },
      true,
    );
    refresh();
  });

  useRealtimeEvent('chat.conversation', ({ conversation }) => {
    const previous = findConversation(queryClient, conversation.id);
    upsertConversation(
      queryClient,
      { ...conversation, unreadCount: previous?.unreadCount ?? conversation.unreadCount },
      false,
    );
    refresh();
  });

  useRealtimeEvent('chat.read', ({ conversationId, readerRole }) => {
    // Хтось із команди (ця вкладка чи інша) прочитав повідомлення студента.
    if (readerRole !== 'support') return;
    upsertRead(queryClient, conversationId);
  });

  const connected = useRealtimeConnected();
  const wasConnected = useRef(connected);
  useEffect(() => {
    if (connected && !wasConnected.current) refresh();
    wasConnected.current = connected;
    // `refresh` залежить лише від стабільного query client.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);
}

function upsertRead(queryClient: ReturnType<typeof useQueryClient>, conversationId: string) {
  const previous = findConversation(queryClient, conversationId);
  if (previous && previous.unreadCount !== 0) {
    upsertConversation(queryClient, { ...previous, unreadCount: 0 }, false);
  }
}

/**
 * True, коли живий стрім не працює кілька секунд (короткі розриви при перепідключеннях це
 * норма і банера не варті).
 */
export function useReconnecting(): boolean {
  const connected = useRealtimeConnected();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (connected) return;
    const timer = window.setTimeout(() => setTimedOut(true), RECONNECT_NOTICE_MS);
    return () => {
      window.clearTimeout(timer);
      setTimedOut(false);
    };
  }, [connected]);

  return !connected && timedOut;
}
