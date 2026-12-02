'use client';

import type { StudentTestSummary } from '@formula/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { attemptsApi } from '../api/attempts-api';
import { type TestListQuery, testsApi } from '../api/tests-api';
import type { ListedCollection } from '../types';
import { learningKeys, retryOnServerError } from './query-keys';

// Списки тестів містять власний прогрес студента, тому їх перечитуємо щоразу, коли екран їх показує.

/** Опубліковані тести зі списків баз / буклетів / AMPS. Поки вантажиться фільтр, лишається попередній результат. */
export function useCollectionTests(query: TestListQuery) {
  return useQuery({
    queryKey: learningKeys.collection(query),
    queryFn: () => testsApi.list(query),
    staleTime: 0,
    placeholderData: keepPreviousData,
    retry: retryOnServerError,
  });
}

export function useTestFilters(collection: ListedCollection, category?: string) {
  return useQuery({
    queryKey: [...learningKeys.filters(collection), category ?? ''],
    queryFn: () => testsApi.filters(collection, category),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    retry: retryOnServerError,
  });
}

/** Тести підтеми. Для закритої підтеми передавай `enabled: false`: api там відповідає 403. */
export function useSubtopicTests(subtopicId: string, enabled: boolean) {
  return useQuery({
    queryKey: learningKeys.subtopicTests(subtopicId),
    queryFn: () => testsApi.forSubtopic(subtopicId),
    enabled,
    staleTime: 0,
    retry: retryOnServerError,
  });
}

export function useFavoriteTests() {
  return useQuery({
    queryKey: learningKeys.favorites,
    queryFn: testsApi.favorites,
    staleTime: 0,
    retry: retryOnServerError,
  });
}

/** Один тест із прогресом студента. `initialData` (зі списку) прибирає помітний крок завантаження. */
export function useTest(testId: string, initialData?: StudentTestSummary) {
  return useQuery({
    queryKey: learningKeys.test(testId),
    queryFn: () => testsApi.one(testId),
    ...(initialData ? { initialData } : {}),
    staleTime: 0,
    retry: retryOnServerError,
  });
}

/** Усі спроби тесту, нові першими. Вантажаться на вимогу (панель історії, пошук останнього результату). */
export function useAttemptHistory(testId: string, enabled: boolean) {
  return useQuery({
    queryKey: learningKeys.history(testId),
    queryFn: () => attemptsApi.history(testId),
    enabled,
    staleTime: 0,
    retry: retryOnServerError,
  });
}

/**
 * Зберігає тест або прибирає зі збережених. Зірка перемикається відразу в усіх закешованих списках
 * і відкочується, якщо api відмовить, тож клік завжди відчувається миттєвим.
 */
export function useToggleFavorite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ testId, favorite }: { testId: string; favorite: boolean }) => {
      await (favorite ? testsApi.addFavorite(testId) : testsApi.removeFavorite(testId));
    },

    onMutate: async ({ testId, favorite }) => {
      await queryClient.cancelQueries({ queryKey: learningKeys.testLists });
      const snapshots = queryClient.getQueriesData<StudentTestSummary[]>({
        queryKey: learningKeys.testLists,
      });

      queryClient.setQueriesData<StudentTestSummary[]>(
        { queryKey: learningKeys.testLists },
        (tests) =>
          tests?.map((test) => (test.id === testId ? { ...test, isFavorite: favorite } : test)),
      );
      queryClient.setQueryData<StudentTestSummary>(learningKeys.test(testId), (test) =>
        test ? { ...test, isFavorite: favorite } : test,
      );

      return { snapshots };
    },

    onError: (_error, { testId }, context) => {
      for (const [key, data] of context?.snapshots ?? []) queryClient.setQueryData(key, data);
      void queryClient.invalidateQueries({ queryKey: learningKeys.test(testId) });
    },

    onSettled: () => queryClient.invalidateQueries({ queryKey: learningKeys.favorites }),
  });
}
