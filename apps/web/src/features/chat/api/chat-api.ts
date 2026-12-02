import {
  CHAT,
  type ChatConversation,
  type ChatConversationListQuery,
  type ChatMessage,
  type ChatMessagesPage,
  type ChatStatus,
  type ChatThread,
  type SendChatMessageInput,
} from '@formula/shared';

import { apiFetch, apiFetchPage } from '@/lib/api-client';

export interface ReadReceipt {
  readAt: string;
}

/**
 * Виклики, потрібні одному треду. У студента один тред (`/chat`), в адміна по одному на
 * розмову (`/admin/chat/conversations/:id`); UI треду й хуки працюють з будь-яким.
 */
export interface ThreadEndpoints {
  thread: () => Promise<ChatThread>;
  /** Повідомлення, старші за вказане (найстаріше на екрані), від найстарішого. */
  older: (before: string, limit?: number) => Promise<ChatMessagesPage>;
  send: (input: SendChatMessageInput) => Promise<ChatMessage>;
  /** Позначає повідомлення іншої сторони прочитаними. */
  markRead: () => Promise<ReadReceipt>;
  typing: () => Promise<unknown>;
}

function threadEndpoints(base: string): ThreadEndpoints {
  return {
    thread: () => apiFetch<ChatThread>(base),
    older: (before, limit = CHAT.PAGE_SIZE) =>
      apiFetch<ChatMessagesPage>(
        `${base}/messages?before=${encodeURIComponent(before)}&limit=${limit}`,
      ),
    send: (input) => apiFetch<ChatMessage>(`${base}/messages`, { method: 'POST', body: input }),
    markRead: () => apiFetch<ReadReceipt>(`${base}/read`, { method: 'POST' }),
    typing: () => apiFetch<unknown>(`${base}/typing`, { method: 'POST' }),
  };
}

/** Власна розмова студента з командою підтримки (створюється при першому виклику). */
export const studentChatApi: ThreadEndpoints = threadEndpoints('/chat');

const ADMIN_BASE = '/admin/chat/conversations';

/** Api потребує розділ `support`: усім іншим відповідає 403. */
export const adminChatApi = {
  /** Відсортовано за останньою активністю; `unreadCount` рахує непрочитані повідомлення студентів. */
  conversations: ({ status, q, page, limit }: ChatConversationListQuery) => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    if (page) params.set('page', String(page));
    if (limit) params.set('limit', String(limit));
    return apiFetchPage<ChatConversation>(`${ADMIN_BASE}?${params.toString()}`);
  },
  thread: (conversationId: string): ThreadEndpoints =>
    threadEndpoints(`${ADMIN_BASE}/${conversationId}`),
  setStatus: (conversationId: string, status: ChatStatus) =>
    apiFetch<ChatConversation>(`${ADMIN_BASE}/${conversationId}`, {
      method: 'PATCH',
      body: { status },
    }),
};
