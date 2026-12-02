'use client';

import type { DictionaryEntry, DictionaryKind } from '@formula/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { learningKeys, retryOnServerError } from '@/features/learning/hooks/query-keys';

import { catalogsApi, studyApi } from '../api/study-api';

export const SAVED_KEY = ['study', 'saved'] as const;
export const DICTIONARY_KEY = ['study', 'dictionary'] as const;

/** Усе збережене разом із папками. Один закешований запит обслуговує кожну закладку на сторінці. */
export function useSavedOverview() {
  return useQuery({
    queryKey: SAVED_KEY,
    queryFn: studyApi.overview,
    staleTime: 30_000,
    retry: retryOnServerError,
  });
}

/** Виконує зміну збережених елементів і перечитує те, що їх показує. */
export function useSavedMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (change: () => Promise<unknown>) => change(),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: SAVED_KEY }),
        queryClient.invalidateQueries({ queryKey: learningKeys.testLists }),
      ]),
  });
}

export function useSavedQuestion(questionId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['study', 'question', questionId],
    queryFn: () => studyApi.question(questionId),
    enabled,
    staleTime: 0,
    retry: retryOnServerError,
  });
}

export function useDictionary() {
  const query = useQuery({
    queryKey: DICTIONARY_KEY,
    queryFn: catalogsApi.dictionary,
    staleTime: 60_000,
    retry: retryOnServerError,
  });

  const byKind = useMemo(() => {
    const result: Record<DictionaryKind, DictionaryEntry[]> = {
      category: [],
      year: [],
      specialty: [],
      base_subject: [],
    };
    for (const entry of query.data ?? []) result[entry.kind].push(entry);
    return result;
  }, [query.data]);

  return { ...query, byKind };
}
