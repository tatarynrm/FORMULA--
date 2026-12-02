import { ApiClientError } from '@/lib/api-client';

import type { ConversationListFilter } from '../types';

const ROOT = ['chat'] as const;

/** Одне місце для всіх ключів TanStack Query чату, щоб живі оновлення знаходили потрібний кеш. */
export const chatKeys = {
  all: ROOT,
  /** Власний тред студента. */
  studentThread: [...ROOT, 'student', 'thread'] as const,
  /** Префікс кожного адмінського треду. */
  adminThreads: [...ROOT, 'admin', 'thread'] as const,
  adminThread: (conversationId: string) => [...ROOT, 'admin', 'thread', conversationId] as const,
  /** Префікс кожного фільтра списку вхідних. */
  conversations: [...ROOT, 'admin', 'conversations'] as const,
  conversationList: (filter: ConversationListFilter) =>
    [...ROOT, 'admin', 'conversations', filter] as const,
};

/** Відповідь 4xx не зміниться від повторного запиту; повтор має сенс лише для помилок мережі й сервера. */
export function retryOnServerError(failureCount: number, error: unknown): boolean {
  const clientError =
    error instanceof ApiClientError && error.statusCode >= 400 && error.statusCode < 500;
  return !clientError && failureCount < 1;
}
