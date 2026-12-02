'use client';

import type { AttemptResult } from '@formula/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type StartAttemptInput, attemptsApi } from '../api/attempts-api';
import { learningKeys, retryOnServerError } from './query-keys';

/**
 * Незавершена спроба з питаннями й збереженими відповідями. Читається заново при кожному візиті
 * і скидається, коли екран закривається: runner будує локальний стан із цього знімка, а старий
 * закешований приховав би відповіді, збережені після нього.
 */
export function useAttemptSession(attemptId: string) {
  return useQuery({
    queryKey: learningKeys.attempt(attemptId),
    queryFn: () => attemptsApi.session(attemptId),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: retryOnServerError,
  });
}

/** Результат завершеної спроби. Читається заново щоразу: ситуаційний змінюється після перевірки. */
export function useAttemptResult(attemptId: string) {
  return useQuery({
    queryKey: learningKeys.result(attemptId),
    queryFn: () => attemptsApi.result(attemptId),
    staleTime: 0,
    retry: retryOnServerError,
  });
}

/** Усе, що показує стан тесту (списки, історія, цифри на головній), треба перечитати після зміни спроб. */
function useRefreshTestState() {
  const queryClient = useQueryClient();

  return (testId: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: learningKeys.testLists }),
      queryClient.invalidateQueries({ queryKey: learningKeys.test(testId) }),
      queryClient.invalidateQueries({ queryKey: learningKeys.history(testId) }),
      queryClient.invalidateQueries({ queryKey: learningKeys.progress }),
    ]);
}

/** Запускає тест або повертає незавершену спробу цього тесту (тоді вибрані опції ігноруються). */
export function useStartAttempt() {
  const refresh = useRefreshTestState();

  return useMutation({
    mutationFn: ({ testId, ...input }: StartAttemptInput & { testId: string }) =>
      attemptsApi.start(testId, input),
    onSuccess: (session) => refresh(session.test.id),
  });
}

/** "Назад" during an exam: deletes the attempt. */
export function useDiscardAttempt() {
  const refresh = useRefreshTestState();

  return useMutation({
    mutationFn: ({ attemptId }: { attemptId: string; testId: string }) =>
      attemptsApi.discard(attemptId),
    onSuccess: (_result, { testId }) => refresh(testId),
  });
}

/**
 * Закриває спробу й кладе її результат у кеш, щоб сторінка результату відкривалась без запиту.
 * Запит незавершеної спроби не чіпаємо: він скидається, коли runner закривається, а перечитування
 * зараз дало б лише "вже завершено" і перекинуло б на іншу сторінку раніше, ніж runner закінчить.
 */
export function useFinishAttempt() {
  const queryClient = useQueryClient();
  const refresh = useRefreshTestState();

  return useMutation({
    mutationFn: (attemptId: string) => attemptsApi.finish(attemptId),
    onSuccess: (result: AttemptResult) => {
      queryClient.setQueryData(learningKeys.result(result.attempt.id), result);
      return refresh(result.test.id);
    },
  });
}
