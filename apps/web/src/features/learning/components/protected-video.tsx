'use client';

import { useRef, useState } from 'react';

import { fileUrl } from '@/lib/files';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { ensureFreshSession } from '../utils/session';

const RETRY_PAUSE_MS = 60_000;

interface ProtectedVideoProps {
  /** Id завантаженого відео. Api віддає його з Range-запитами, тож перемотування працює. */
  fileId: string;
  /** Доступна назва плеєра. */
  title: string;
  className?: string;
}

/**
 * Сам відеофайл у нативному плеєрі. Довгий урок може пережити cookie сесії, якою браузер
 * тягне наступну частину: коли відтворення падає, сесію оновлюють, а відео вантажать
 * знову з того самого моменту.
 */
export function ProtectedVideo({ fileId, title, className }: ProtectedVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const resumeRef = useRef<{ time: number; play: boolean } | null>(null);
  const retriedAtRef = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const base = fileUrl(fileId);

  async function handleError() {
    const video = videoRef.current;
    // Друга помилка відразу після повтору справжня; значно пізніше це знову прострочене посилання.
    if (!video || Date.now() - retriedAtRef.current < RETRY_PAUSE_MS) return;
    retriedAtRef.current = Date.now();

    resumeRef.current = { time: video.currentTime, play: !video.paused };
    await ensureFreshSession();
    setAttempt((current) => current + 1);
  }

  function handleLoadedMetadata() {
    const video = videoRef.current;
    const resume = resumeRef.current;
    if (!video || !resume) return;

    resumeRef.current = null;
    video.currentTime = resume.time;
    if (resume.play) void video.play().catch(() => undefined);
  }

  return (
    <video
      ref={videoRef}
      src={attempt > 0 ? `${base}?retry=${attempt}` : base}
      controls
      playsInline
      preload="metadata"
      aria-label={title}
      onError={() => void handleError()}
      onLoadedMetadata={handleLoadedMetadata}
      className={cn('bg-foreground aspect-video w-full rounded-2xl', className)}
    >
      {t.learning.subtopic.materials.videoFallback}
    </video>
  );
}
