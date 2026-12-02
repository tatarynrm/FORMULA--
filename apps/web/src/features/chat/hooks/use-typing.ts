'use client';

import { CHAT } from '@formula/shared';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useRealtimeEvent } from '@/features/realtime/hooks/use-realtime-event';

import type { ThreadScope } from '../types';

/**
 * Обидва напрямки "друкує": `notifyTyping` повідомляє api не частіше ніж раз на
 * `TYPING_THROTTLE_MS`; `typingName` це хто друкує з іншого боку, скидається після
 * `TYPING_TTL_MS` тиші або щойно прийде його повідомлення.
 */
export function useTyping(scope: ThreadScope, conversationId: string | undefined) {
  const [typingName, setTypingName] = useState<string | null>(null);
  const lastSentAt = useRef(0);
  const clearTimer = useRef<number | null>(null);

  const clear = useCallback(() => {
    if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
    clearTimer.current = null;
    setTypingName(null);
  }, []);

  useRealtimeEvent('chat.typing', (event) => {
    if (event.conversationId !== conversationId || event.role === scope.side) return;
    setTypingName(event.name);
    if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(() => setTypingName(null), CHAT.TYPING_TTL_MS);
  });

  useRealtimeEvent('chat.message', (event) => {
    if (event.message.conversationId === conversationId && event.message.senderRole !== scope.side)
      clear();
  });

  // Інша розмова (або жодної): той, хто друкував, уже не актуальний.
  useEffect(() => clear, [conversationId, clear]);

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastSentAt.current < CHAT.TYPING_THROTTLE_MS) return;
    lastSentAt.current = now;
    scope.endpoints.typing().catch(() => {
      // Втрачена підказка про набір не варта помилки.
    });
  }, [scope]);

  return { typingName, notifyTyping };
}
