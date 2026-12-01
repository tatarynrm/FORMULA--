import type { StudentTestSummary, TestFilterOptions } from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

import type { ListedCollection, TestFilterValues } from '../types';

export interface TestListQuery extends TestFilterValues {
  collection: ListedCollection;
  /** Free text matched against the test title. */
  q?: string;
}

function toSearch(query: TestListQuery): string {
  const params = new URLSearchParams({ collection: query.collection });
  if (query.category) params.set('category', query.category);
  if (query.year) params.set('year', String(query.year));
  if (query.specialty) params.set('specialty', query.specialty);
  if (query.topic) params.set('topic', query.topic);
  if (query.day) params.set('day', String(query.day));
  const text = query.q?.trim();
  if (text) params.set('q', text);
  return params.toString();
}

export const testsApi = {
  list: (query: TestListQuery) => apiFetch<StudentTestSummary[]>(`/tests?${toSearch(query)}`),
  /** With a `category` the topics are those of that subject. */
  filters: (collection: ListedCollection, category?: string) =>
    apiFetch<TestFilterOptions>(
      `/tests/filters?${new URLSearchParams({ collection, ...(category ? { category } : {}) })}`,
    ),
  one: (testId: string) => apiFetch<StudentTestSummary>(`/tests/${testId}`),
  /** Answers 403 while the student has no access to the subtopic, so ask only for open ones. */
  forSubtopic: (subtopicId: string) =>
    apiFetch<StudentTestSummary[]>(`/subtopics/${subtopicId}/tests`),
  favorites: () => apiFetch<StudentTestSummary[]>('/favorites'),
  addFavorite: (testId: string) =>
    apiFetch<{ saved: true }>(`/favorites/${testId}`, { method: 'PUT' }),
  removeFavorite: (testId: string) =>
    apiFetch<{ saved: false }>(`/favorites/${testId}`, { method: 'DELETE' }),
};
