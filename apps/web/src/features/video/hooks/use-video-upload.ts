'use client';

import { VIDEO_UPLOAD, type VideoUploadSession } from '@formula/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type DetailedError, Upload } from 'tus-js-client';

import { useBeforeUnload } from '@/features/learning/hooks/use-before-unload';
import { formatFileSize } from '@/lib/files';
import { format } from '@/lib/format';
import { t } from '@/locales';

import { videoApi } from '../api/video-api';

/** Файл шлемо шматками: якщо обірветься зв'язок, втрачаємо шматок, а не всю лекцію. */
const CHUNK_BYTES = 16 * 1024 * 1024;
/** Паузи перед новою спробою після помилки (мс), потім здаємось. */
const RETRY_DELAYS_MS = [0, 3_000, 5_000, 10_000, 20_000, 60_000, 120_000, 300_000, 600_000];

export type VideoUploadState =
  | { phase: 'idle' }
  | { phase: 'preparing'; fileName: string }
  | {
      phase: 'uploading';
      fileName: string;
      percent: number;
      sentBytes: number;
      totalBytes: number;
      bytesPerSecond: number;
    }
  | { phase: 'done'; fileName: string }
  | { phase: 'error'; message: string };

const EXTENSION_TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
};

/** Тип відеофайлу. Для деяких (MKV) браузер його не дає, тоді дивимось на розширення. */
export function videoMimeType(file: File): string | null {
  if ((VIDEO_UPLOAD.mimeTypes as readonly string[]).includes(file.type)) return file.type;
  const dot = file.name.lastIndexOf('.');
  return dot >= 0 ? (EXTENSION_TYPES[file.name.slice(dot).toLowerCase()] ?? null) : null;
}

/** "lesson.final.mp4" -> "lesson.final": назва файлу пасує як перша назва. */
function titleOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return (dot > 0 ? name.slice(0, dot) : name).slice(0, 200) || name.slice(0, 200);
}

/** Bunny's response explains auth failures; never include the signed request headers here. */
function uploadFailureDetail(error: Error): string | null {
  const response = (error as DetailedError).originalResponse;
  if (!response) return null;

  const status = response.getStatus();
  const body = response.getBody().replace(/\s+/g, ' ').trim().slice(0, 180);
  return body ? `Bunny HTTP ${status}: ${body}` : `Bunny HTTP ${status}`;
}

interface Options {
  subtopicId: string;
  maxBytes: number;
  /** Відео створено: у списку матеріалів воно має показатись як "завантажується". */
  onStarted: () => void;
  /** Завантаження закінчилось (вдало, з помилкою чи скасоване): список треба перечитати. */
  onFinished: () => void;
  /** Видаляє матеріал відео, яке так і не дійде. */
  removeMaterial: (materialId: string) => Promise<unknown>;
}

/**
 * Шле відеолекцію з браузера прямо в Bunny Stream (TUS, шматками, з повторами). api лише
 * створює відео й підписує завантаження, тому файл через сервер не йде. Якщо відео не дійшло
 * (скасували чи помилка), воно знову видаляється, щоб у списку не лишалось порожнього запису.
 */
export function useVideoUpload({
  subtopicId,
  maxBytes,
  onStarted,
  onFinished,
  removeMaterial,
}: Options) {
  const copy = t.video.upload;
  const [state, setState] = useState<VideoUploadState>({ phase: 'idle' });
  const uploadRef = useRef<Upload | null>(null);
  const materialRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);
  const lastSampleRef = useRef({ at: 0, bytes: 0, speed: 0 });

  const active = state.phase === 'preparing' || state.phase === 'uploading';
  useBeforeUnload(active);

  // Свіжий removeMaterial, щоб discard мав одну адресу (очищення нижче не має запускатись знову).
  const removeMaterialRef = useRef(removeMaterial);
  useEffect(() => {
    removeMaterialRef.current = removeMaterial;
  }, [removeMaterial]);

  const discard = useCallback(async () => {
    const materialId = materialRef.current;
    materialRef.current = null;
    uploadRef.current = null;
    if (materialId) await removeMaterialRef.current(materialId).catch(() => undefined);
  }, []);

  const start = useCallback(
    async (file: File) => {
      if (uploadRef.current || materialRef.current) return;

      const mimeType = videoMimeType(file);
      if (!mimeType) return setState({ phase: 'error', message: copy.wrongType });
      if (file.size > maxBytes) {
        return setState({
          phase: 'error',
          message: format(copy.tooLarge, { max: formatFileSize(maxBytes) }),
        });
      }

      cancelledRef.current = false;
      lastSampleRef.current = { at: 0, bytes: 0, speed: 0 };
      setState({ phase: 'preparing', fileName: file.name });

      let session: VideoUploadSession;
      try {
        session = await videoApi.startUpload(subtopicId, {
          title: titleOf(file.name),
          sizeBytes: file.size,
          mimeType,
        });
      } catch {
        return setState({ phase: 'error', message: copy.startFailed });
      }

      materialRef.current = session.material.id;
      onStarted();

      const { upload: ticket } = session;
      const upload = new Upload(file, {
        endpoint: ticket.endpoint,
        retryDelays: RETRY_DELAYS_MS,
        chunkSize: CHUNK_BYTES,
        // Нове відео, це нове завантаження: не продовжуємо старе, знайдене за відбитком файлу.
        storeFingerprintForResuming: false,
        headers: {
          AuthorizationSignature: ticket.signature,
          AuthorizationExpire: String(ticket.expiresAt),
          VideoId: ticket.videoId,
          LibraryId: ticket.libraryId,
        },
        metadata: { filetype: mimeType, title: file.name },
        onProgress: (sent, total) => {
          const now = Date.now();
          const last = lastSampleRef.current;
          // Швидкість згладжуємо: одного заміру на секунду досить, щоб не смикалось.
          if (now - last.at >= 1000) {
            const instant = last.at ? ((sent - last.bytes) * 1000) / (now - last.at) : 0;
            lastSampleRef.current = {
              at: now,
              bytes: sent,
              speed: last.speed ? last.speed * 0.7 + instant * 0.3 : instant,
            };
          }
          setState({
            phase: 'uploading',
            fileName: file.name,
            percent: total > 0 ? Math.min(100, Math.floor((sent / total) * 100)) : 0,
            sentBytes: sent,
            totalBytes: total,
            bytesPerSecond: lastSampleRef.current.speed,
          });
        },
        onSuccess: () => {
          uploadRef.current = null;
          materialRef.current = null;
          setState({ phase: 'done', fileName: file.name });
          onFinished();
        },
        onError: (error) => {
          if (cancelledRef.current) return;
          const detail = uploadFailureDetail(error);
          if (detail) console.error('Bunny TUS upload failed:', detail);
          void discard().then(() => {
            setState({
              phase: 'error',
              message: detail ? `${copy.failed} (${detail})` : copy.failed,
            });
            onFinished();
          });
        },
      });

      uploadRef.current = upload;
      upload.start();
    },
    [subtopicId, maxBytes, copy, onStarted, onFinished, discard],
  );

  const cancel = useCallback(async () => {
    cancelledRef.current = true;
    const upload = uploadRef.current;
    // Не кожен сервер вміє завершувати завантаження, відео видаляємо нижче в будь-якому разі.
    await upload?.abort(true).catch(() => undefined);
    await discard();
    setState({ phase: 'idle' });
    onFinished();
  }, [discard, onFinished]);

  const reset = useCallback(() => setState({ phase: 'idle' }), []);

  // Якщо пішли зі сторінки (а не закрили вкладку), завантаження зупиняємо й недовантажене відео видаляємо.
  useEffect(
    () => () => {
      if (!uploadRef.current) return;
      cancelledRef.current = true;
      void uploadRef.current.abort(true).catch(() => undefined);
      void discard();
    },
    [discard],
  );

  return { state, active, start, cancel, reset };
}
