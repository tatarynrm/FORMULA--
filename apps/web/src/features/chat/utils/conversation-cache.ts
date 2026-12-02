import type { ChatConversation } from '@formula/shared';
import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import { chatKeys } from '../hooks/chat-keys';
import type { ConversationListFilter, ConversationPage } from '../types';

type ListData = InfiniteData<ConversationPage, number>;

/** Той самий збіг, що робить api для `q`: ім'я, прізвище або email, без урахування регістру. */
function matchesSearch(conversation: ChatConversation, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const { name, surname, email } = conversation.student;
  return `${name} ${surname} ${email}`.toLowerCase().includes(needle);
}

function isFilter(value: unknown): value is ConversationListFilter {
  return typeof value === 'object' && value !== null && 'status' in value && 'q' in value;
}

/** Викликає `update` для кожної закешованої сторінки кожного списку вхідних, з фільтром цього списку. */
function updateLists(
  queryClient: QueryClient,
  update: (
    items: ChatConversation[],
    filter: ConversationListFilter,
    pageIndex: number,
  ) => ChatConversation[],
): void {
  for (const query of queryClient.getQueryCache().findAll({ queryKey: chatKeys.conversations })) {
    const filter = query.queryKey[3];
    if (!isFilter(filter)) continue;
    queryClient.setQueryData<ListData>(query.queryKey, (data) =>
      data
        ? {
            ...data,
            pages: data.pages.map((page, index) => ({
              ...page,
              items: update(page.items, filter, index),
            })),
          }
        : data,
    );
  }
}

/**
 * Ставить розмову туди, де їй місце в кожному закешованому списку: нагору тих списків, яким вона
 * підходить (за статусом, пошуком), і прибирає з тих, яким уже ні. `moveToTop` для нового
 * повідомлення (змінилась остання активність); перемикання статусу лишає позицію, якщо рядок уже є.
 */
export function upsertConversation(
  queryClient: QueryClient,
  conversation: ChatConversation,
  moveToTop: boolean,
): void {
  updateLists(queryClient, (items, filter, pageIndex) => {
    const matches = conversation.status === filter.status && matchesSearch(conversation, filter.q);
    const index = items.findIndex((item) => item.id === conversation.id);

    if (!matches) return index === -1 ? items : items.filter((item) => item.id !== conversation.id);
    if (index !== -1 && !moveToTop) {
      return items.map((item) => (item.id === conversation.id ? conversation : item));
    }
    const rest = items.filter((item) => item.id !== conversation.id);
    return pageIndex === 0 ? [conversation, ...rest] : rest;
  });
}

/** Змінює один рядок на місці (наприклад, бейдж непрочитаних після прочитання треду). */
export function patchConversation(
  queryClient: QueryClient,
  conversationId: string,
  patch: (conversation: ChatConversation) => ChatConversation,
): void {
  updateLists(queryClient, (items) =>
    items.map((item) => (item.id === conversationId ? patch(item) : item)),
  );
}

/** Рядок розмови в тому вигляді, як його знають списки (з будь-яким фільтром), якщо він у кеші. */
export function findConversation(
  queryClient: QueryClient,
  conversationId: string,
): ChatConversation | undefined {
  for (const query of queryClient.getQueryCache().findAll({ queryKey: chatKeys.conversations })) {
    const data = query.state.data as ListData | undefined;
    for (const page of data?.pages ?? []) {
      const found = page.items.find((item) => item.id === conversationId);
      if (found) return found;
    }
  }
  return undefined;
}
