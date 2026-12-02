'use client';

import type { StudentListQuery } from '@formula/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type StudentNamePatch, studentsApi } from '../api/students-api';
import { adminKeys, adminQueryOptions } from './query-keys';

export const STUDENTS_PAGE_SIZE = 20;

/** Хто онлайн, змінюється щохвилини, тому відкритий список перезапитується так часто. */
const PRESENCE_REFRESH_MS = 30_000;

export function useStudents(query: Omit<StudentListQuery, 'limit'>) {
  return useQuery({
    queryKey: adminKeys.students(query),
    queryFn: () => studentsApi.list({ ...query, limit: STUDENTS_PAGE_SIZE }),
    // Поки вантажиться наступна сторінка, лишаємо попередню на екрані, щоб список не мигав.
    placeholderData: keepPreviousData,
    refetchInterval: PRESENCE_REFRESH_MS,
    ...adminQueryOptions,
  });
}

/** Один студент із профілем, прогресом, доступами й сесіями. */
export function useStudent(id: string) {
  return useQuery({
    queryKey: adminKeys.student(id),
    queryFn: () => studentsApi.get(id),
    ...adminQueryOptions,
  });
}

export function useStudentAttempts(id: string) {
  return useQuery({
    queryKey: adminKeys.studentAttempts(id),
    queryFn: () => studentsApi.attempts(id),
    ...adminQueryOptions,
  });
}

export function useStudentMutations(id: string) {
  const queryClient = useQueryClient();

  return {
    rename: useMutation({
      mutationFn: (patch: StudentNamePatch) => studentsApi.rename(id, patch),
      onSuccess: (student) => {
        queryClient.setQueryData(adminKeys.student(id), student);
        return queryClient.invalidateQueries({ queryKey: adminKeys.studentsAll });
      },
    }),
    // Сторінка видаленого студента переходить далі; його запити скидаємо, щоб ніщо не перезапитувало 404.
    remove: useMutation({
      mutationFn: () => studentsApi.remove(id),
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: adminKeys.student(id) });
        return queryClient.invalidateQueries({ queryKey: adminKeys.studentsAll });
      },
    }),
  };
}
