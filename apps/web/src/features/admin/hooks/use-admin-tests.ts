'use client';

import type { QuestionInput, TestCollection } from '@formula/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type CreateTestInput, testsAdminApi, type UpdateTestInput } from '../api/tests-api';
import { adminKeys, adminQueryOptions, editorQueryOptions, invalidateContent } from './query-keys';

/** Тести однієї колекції, за потреби однієї підтеми. */
export function useAdminTests(collection: TestCollection, subtopicId?: string) {
  return useQuery({
    queryKey: adminKeys.tests(collection, subtopicId),
    queryFn: () => testsAdminApi.list(collection, subtopicId),
    ...adminQueryOptions,
  });
}

/**
 * Тест з усіма питаннями й варіантами. Редактор копіює його у власний стан форми. Передай
 * `undefined`, поки тест ще не відомий (наприклад категорія підтеми, якої немає).
 */
export function useAdminTest(id: string | undefined) {
  return useQuery({
    queryKey: adminKeys.test(id ?? ''),
    queryFn: () => testsAdminApi.get(id ?? ''),
    enabled: id !== undefined,
    ...editorQueryOptions,
  });
}

export function useTestMutations() {
  const queryClient = useQueryClient();
  const refresh = () => invalidateContent(queryClient);

  return {
    create: useMutation({
      mutationFn: (input: CreateTestInput) => testsAdminApi.create(input),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: UpdateTestInput }) =>
        testsAdminApi.update(id, patch),
      onSuccess: (test) => {
        queryClient.setQueryData(adminKeys.test(test.id), test);
        return refresh();
      },
    }),
    saveQuestions: useMutation({
      mutationFn: ({ id, questions }: { id: string; questions: QuestionInput[] }) =>
        testsAdminApi.saveQuestions(id, questions),
      onSuccess: (test) => {
        queryClient.setQueryData(adminKeys.test(test.id), test);
        return refresh();
      },
    }),
    // Редактор видаленого тесту лишається змонтованим, поки браузер переходить на іншу сторінку; його ключ
    // не входить в інвалідовані області контенту, тому він не перезапитується.
    remove: useMutation({
      mutationFn: (id: string) => testsAdminApi.remove(id),
      onSuccess: refresh,
    }),
  };
}
