'use client';

import type { AuthSession } from '@formula/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { authApi } from '../api/auth-api';
import { getHomePath } from '../utils';
import { CURRENT_USER_KEY } from './use-current-user';

/**
 * Кладе нового користувача в кеш і переходить на `redirectTo` або на домашню сторінку його ролі.
 * `firstStep` (після реєстрації) іде першим і передає `redirectTo` далі як `next`.
 */
function useStartSession(redirectTo?: string, firstStep?: string) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return (session: AuthSession) => {
    queryClient.setQueryData(CURRENT_USER_KEY, session.user);
    const destination = redirectTo ?? getHomePath(session.user.role);
    router.replace(
      firstStep
        ? `${firstStep}${redirectTo ? `?next=${encodeURIComponent(redirectTo)}` : ''}`
        : destination,
    );
    router.refresh();
  };
}

export function useLogin(redirectTo?: string) {
  const startSession = useStartSession(redirectTo);
  return useMutation({ mutationFn: authApi.login, onSuccess: startSession });
}

export function useRegister(redirectTo?: string) {
  const startSession = useStartSession(redirectTo, '/onboarding');
  return useMutation({ mutationFn: authApi.register, onSuccess: startSession });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      // Скидаємо кожен закешований запит, що залежить від користувача, навіть якщо сам запит не вдався.
      queryClient.clear();
      router.replace('/login');
      router.refresh();
    },
  });
}

/** Cookie сесії оновлює api, тому закешованому користувачу треба лише свіжі дані. */
export function useChangePassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: (session) => queryClient.setQueryData(CURRENT_USER_KEY, session.user),
  });
}
