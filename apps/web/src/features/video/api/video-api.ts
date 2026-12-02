import type { VideoPlayback, VideoSettings, VideoUploadSession } from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

export interface StartVideoUploadInput {
  title: string;
  sizeBytes: number;
  mimeType: string;
}

/** Відеолекції в Bunny Stream. */
export const videoApi = {
  /** Адмін: чи йдуть відео в Bunny Stream і які ліміти завантаження. */
  settings: () => apiFetch<VideoSettings>('/admin/video-settings'),

  /** Адмін: створює відео та його матеріал, віддає браузеру підписаний квиток. */
  startUpload: (subtopicId: string, input: StartVideoUploadInput) =>
    apiFetch<VideoUploadSession>(`/admin/subtopics/${subtopicId}/videos`, {
      method: 'POST',
      body: input,
    }),

  /** Підписана адреса плеєра. 404, якщо нема доступу, і 409, поки відео обробляється. */
  playback: (materialId: string) => apiFetch<VideoPlayback>(`/materials/${materialId}/playback`),
};
