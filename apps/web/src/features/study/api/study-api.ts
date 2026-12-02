import type {
  DictionaryEntry,
  DictionaryKind,
  FolderChoice,
  FolderGroup,
  FolderPreset,
  SavedOverview,
  SavedQuestionDetail,
} from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

/** "Збережені": folders, tests, questions and base topics. */
export const studyApi = {
  overview: () => apiFetch<SavedOverview>('/saved'),
  saveTest: (testId: string, folder: FolderChoice) =>
    apiFetch(`/saved/tests/${testId}`, { method: 'PUT', body: { folder } }),
  question: (questionId: string) => apiFetch<SavedQuestionDetail>(`/saved/questions/${questionId}`),
  saveQuestion: (questionId: string, folder: FolderChoice) =>
    apiFetch(`/saved/questions/${questionId}`, { method: 'PUT', body: { folder } }),
  removeQuestion: (questionId: string) =>
    apiFetch(`/saved/questions/${questionId}`, { method: 'DELETE' }),
  saveTopic: (subject: string, topic: string, folder: FolderChoice) =>
    apiFetch('/saved/topics', { method: 'PUT', body: { subject, topic, folder } }),
  removeTopic: (id: string) => apiFetch(`/saved/topics/${id}`, { method: 'DELETE' }),
  renameFolder: (id: string, name: string) =>
    apiFetch(`/saved/folders/${id}`, { method: 'PATCH', body: { name } }),
  deleteFolder: (id: string) => apiFetch(`/saved/folders/${id}`, { method: 'DELETE' }),
};

/** Списки, якими керує команда (розділ адмінки `catalogs`). */
export const catalogsApi = {
  dictionary: () => apiFetch<DictionaryEntry[]>('/test-dictionary'),
  addEntry: (kind: DictionaryKind, value: string) =>
    apiFetch<DictionaryEntry[]>('/admin/catalogs/dictionary', {
      method: 'POST',
      body: { kind, value },
    }),
  removeEntry: (id: string) =>
    apiFetch<DictionaryEntry[]>(`/admin/catalogs/dictionary/${id}`, { method: 'DELETE' }),
  folders: () => apiFetch<FolderPreset[]>('/admin/catalogs/folders'),
  addFolder: (group: FolderGroup, name: string) =>
    apiFetch<FolderPreset[]>('/admin/catalogs/folders', {
      method: 'POST',
      body: { group, name },
    }),
  removeFolder: (id: string) =>
    apiFetch<FolderPreset[]>(`/admin/catalogs/folders/${id}`, { method: 'DELETE' }),
};
