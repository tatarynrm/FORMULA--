'use client';

import { useMemo } from 'react';

import { adminChatApi, studentChatApi } from '../api/chat-api';
import type { ThreadScope } from '../types';
import { chatKeys } from './chat-keys';

/** Власна розмова студента: одна на акаунт, тому scope ніколи не змінюється. */
export const STUDENT_THREAD_SCOPE: ThreadScope = {
  side: 'student',
  queryKey: chatKeys.studentThread,
  endpoints: studentChatApi,
};

/** Погляд адміна на одну розмову. Для того самого id стабільний, тож ефекти не запускаються знову. */
export function useAdminThreadScope(conversationId: string): ThreadScope {
  return useMemo(
    () => ({
      side: 'support',
      queryKey: chatKeys.adminThread(conversationId),
      endpoints: adminChatApi.thread(conversationId),
    }),
    [conversationId],
  );
}
