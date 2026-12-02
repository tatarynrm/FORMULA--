'use client';

import { useQuery } from '@tanstack/react-query';

import { progressApi } from '../api/progress-api';
import { learningKeys, retryOnServerError } from './query-keys';

/** Цифри для головного екрана. Змінюються після кожного завершеного тесту, тому їх завжди перечитуємо. */
export function useProgressSummary() {
  return useQuery({
    queryKey: learningKeys.summary,
    queryFn: progressApi.summary,
    staleTime: 0,
    retry: retryOnServerError,
  });
}

export function useSubjectProgress() {
  return useQuery({
    queryKey: learningKeys.subjectProgress,
    queryFn: progressApi.subjects,
    staleTime: 0,
    retry: retryOnServerError,
  });
}
