'use client';

import { useQuery } from '@tanstack/react-query';

import { ApiClientError } from '@/lib/api-client';

import { videoApi } from '../api/video-api';

const HOUR_MS = 60 * 60 * 1000;

export const videoKeys = {
  settings: ['video', 'settings'] as const,
  playback: (materialId: string) => ['video', 'playback', materialId] as const,
};

/** Адмін: чи йдуть відео в Bunny Stream? Відповідь міняється лише після нового налаштування сервера. */
export function useVideoSettings() {
  return useQuery({
    queryKey: videoKeys.settings,
    queryFn: videoApi.settings,
    staleTime: Infinity,
  });
}

/**
 * Підписана адреса плеєра. Діє чотири години, читається один раз: нова адреса перезапустила б
 * лекцію, яку дивляться, тому у фоні її не оновлюємо.
 */
export function useVideoPlayback(materialId: string, enabled = true) {
  return useQuery({
    queryKey: videoKeys.playback(materialId),
    queryFn: () => videoApi.playback(materialId),
    enabled,
    staleTime: 3 * HOUR_MS,
    refetchOnWindowFocus: false,
    // "Ще не готове" і "нема доступу" від повторного запиту не зміняться.
    retry: (count, error) =>
      !(error instanceof ApiClientError && error.statusCode >= 400 && error.statusCode < 500) &&
      count < 1,
  });
}
