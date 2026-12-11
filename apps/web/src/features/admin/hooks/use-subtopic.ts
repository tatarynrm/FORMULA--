'use client';

import type { AdminSubtopic } from '@formula/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { sortByIds } from '@/lib/sort-by-ids';

import { catalogApi, type MaterialInput, type SubtopicPatch } from '../api/catalog-api';
import { adminKeys, editorQueryOptions, invalidateContent } from './query-keys';

const VIDEO_POLL_MS = 4000;

/** Підтема з описом і матеріалами. Редактор копіює її у власний стан форми. */
export function useSubtopic(id: string) {
  return useQuery({
    queryKey: adminKeys.subtopic(id),
    queryFn: () => catalogApi.getSubtopic(id),
    ...editorQueryOptions,
    // Відео, яке ще вантажиться чи обробляється, змінюється саме, тому скоро питаємо знову.
    refetchInterval: (query) =>
      query.state.data?.materials.some(
        (material) =>
          material.source === 'stream' &&
          (material.video.status === 'uploading' || material.video.status === 'processing'),
      )
        ? VIDEO_POLL_MS
        : false,
  });
}

export function useSubtopicMutations(subtopicId: string) {
  const queryClient = useQueryClient();
  const refresh = () => invalidateContent(queryClient);

  return {
    update: useMutation({
      mutationFn: (patch: SubtopicPatch) => catalogApi.updateSubtopic(subtopicId, patch),
      onSuccess: (subtopic) => {
        queryClient.setQueryData(adminKeys.subtopic(subtopicId), subtopic);
        return refresh();
      },
    }),
    remove: useMutation({
      mutationFn: () => catalogApi.deleteSubtopic(subtopicId),
      // Сторінка видаленої підтеми ще змонтована, поки браузер переходить на іншу.
      onSuccess: () => invalidateContent(queryClient, adminKeys.subtopic(subtopicId)),
    }),
    addMaterial: useMutation({
      mutationFn: (input: MaterialInput) => catalogApi.addMaterial(subtopicId, input),
      onSuccess: refresh,
    }),
    renameMaterial: useMutation({
      mutationFn: ({ id, title, isFree }: { id: string; title: string; isFree?: boolean }) =>
        catalogApi.renameMaterial(id, title, isFree),
      onSuccess: refresh,
    }),
    removeMaterial: useMutation({
      mutationFn: (id: string) => catalogApi.deleteMaterial(id),
      onSuccess: refresh,
    }),
    // Новий порядок показується одразу; при помилці повертаємо старий, а підтему читаємо заново.
    reorderMaterials: useMutation({
      mutationFn: (ids: string[]) => catalogApi.reorderMaterials(subtopicId, ids),
      onMutate: async (ids) => {
        const key = adminKeys.subtopic(subtopicId);
        await queryClient.cancelQueries({ queryKey: key });
        const previous = queryClient.getQueryData<AdminSubtopic>(key);
        queryClient.setQueryData<AdminSubtopic>(
          key,
          (current) => current && { ...current, materials: sortByIds(current.materials, ids) },
        );
        return { previous };
      },
      onError: (_error, _ids, context) => {
        if (context?.previous) {
          queryClient.setQueryData(adminKeys.subtopic(subtopicId), context.previous);
        }
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: adminKeys.subtopic(subtopicId) }),
    }),
  };
}
