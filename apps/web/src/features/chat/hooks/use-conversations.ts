'use client';

import type { ChatStatus } from '@formula/shared';
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { adminChatApi } from '../api/chat-api';
import type { ConversationListFilter, ConversationPage, ThreadData } from '../types';
import { upsertConversation } from '../utils/conversation-cache';
import { setConversation } from '../utils/thread-cache';
import { chatKeys, retryOnServerError } from './chat-keys';

/** Рядків на сторінку списку вхідних; наступна сторінка вантажиться кнопкою в кінці. */
export const CONVERSATIONS_PAGE_SIZE = 30;

/** Список вхідних для одного статусу й пошуку, сторінка за сторінкою, тримається живим через `useInboxRealtime`. */
export function useConversations(filter: ConversationListFilter) {
  return useInfiniteQuery<ConversationPage, Error, ConversationPage[], readonly unknown[], number>({
    queryKey: chatKeys.conversationList(filter),
    queryFn: ({ pageParam }) =>
      adminChatApi.conversations({
        status: filter.status,
        q: filter.q || undefined,
        page: pageParam,
        limit: CONVERSATIONS_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    select: (data) => data.pages,
    placeholderData: keepPreviousData,
    staleTime: 0,
    retry: retryOnServerError,
  });
}

/** Закриває розмову або відкриває знову; відкритий тред і списки одразу йдуть слідом. */
export function useConversationStatus(conversationId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (status: ChatStatus) => adminChatApi.setStatus(conversationId, status),
    onSuccess: (conversation) => {
      queryClient.setQueryData<ThreadData>(chatKeys.adminThread(conversationId), (current) =>
        current ? setConversation(current, conversation) : current,
      );
      upsertConversation(queryClient, conversation, false);
      return queryClient.invalidateQueries({ queryKey: chatKeys.conversations });
    },
  });
}
