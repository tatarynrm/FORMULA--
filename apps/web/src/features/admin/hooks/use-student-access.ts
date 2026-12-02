'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { accessApi } from '../api/access-api';
import { adminKeys, adminQueryOptions, invalidateStudent } from './query-keys';

/** Плоский список усіх підтем для дерева доступів. Завантажується лише поки діалог відкритий. */
export function useCatalogSubtopics(enabled: boolean) {
  return useQuery({
    queryKey: adminKeys.catalogSubtopics,
    queryFn: accessApi.listSubtopics,
    enabled,
    ...adminQueryOptions,
  });
}

/** Окремі підтеми, до яких студенту дав доступ адмін (або згодом оплата). */
export function useStudentGrants(userId: string, enabled: boolean) {
  return useQuery({
    queryKey: adminKeys.access(userId),
    queryFn: () => accessApi.listGrants(userId),
    enabled,
    ...adminQueryOptions,
  });
}

/** Цілі предмети, відкриті студенту: усі їхні підтеми, зокрема й додані пізніше. */
export function useSubjectGrants(userId: string, enabled: boolean) {
  return useQuery({
    queryKey: adminKeys.subjectAccess(userId),
    queryFn: () => accessApi.listSubjectGrants(userId),
    enabled,
    ...adminQueryOptions,
  });
}

/**
 * Виклики видачі й відкликання відповідають оновленим списком студента, який замінює закешований;
 * сторінка студента та список (кількості доступів) читаються заново.
 */
export function useAccessMutations(userId: string) {
  const queryClient = useQueryClient();
  const settle = (key: readonly unknown[]) => (grants: unknown) => {
    queryClient.setQueryData(key, grants);
    return invalidateStudent(queryClient, userId);
  };

  return {
    setGrants: useMutation({
      mutationFn: (subtopicIds: string[]) => accessApi.setGrants(userId, subtopicIds),
      onSuccess: settle(adminKeys.access(userId)),
    }),
    revoke: useMutation({
      mutationFn: (subtopicId: string) => accessApi.revoke(userId, subtopicId),
      onSuccess: settle(adminKeys.access(userId)),
    }),
    grantSubject: useMutation({
      mutationFn: (subjectId: string) => accessApi.grantSubject(userId, subjectId),
      onSuccess: settle(adminKeys.subjectAccess(userId)),
    }),
    revokeSubject: useMutation({
      mutationFn: (subjectId: string) => accessApi.revokeSubject(userId, subjectId),
      onSuccess: settle(adminKeys.subjectAccess(userId)),
    }),
  };
}
