'use client';

import { useQuery } from '@tanstack/react-query';

import { authApi } from '../api/auth-api';

export const CURRENT_USER_KEY = ['auth', 'me'] as const;

/** Поточний користувач або помилка, коли немає валідної сесії. Усі компоненти ділять один запит. */
export function useCurrentUser() {
  return useQuery({
    queryKey: CURRENT_USER_KEY,
    queryFn: async () => (await authApi.me()).user,
    staleTime: 5 * 60_000,
    retry: false,
  });
}
