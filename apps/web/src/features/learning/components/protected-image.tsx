'use client';

import { useState } from 'react';

import { fileUrl } from '@/lib/files';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { ensureFreshSession } from '../utils/session';

interface ProtectedImageProps {
  /** Id завантаженої картинки. */
  fileId: string;
  /** Завжди давай змістовний опис (картинки питань і варіантів несуть зміст). */
  alt: string;
  className?: string;
}

/**
 * Картинка зі сховища файлів. Браузер тягне її з cookie сесії, яка могла прострочитись, поки
 * сторінка стояла відкритою: при невдалому завантаженні сесію оновлюють, і картинку запитують
 * ще раз, перш ніж показати плитку з помилкою.
 */
export function ProtectedImage({ fileId, alt, className }: ProtectedImageProps) {
  const [retried, setRetried] = useState(false);
  const [failed, setFailed] = useState(false);
  const base = fileUrl(fileId);

  async function handleError() {
    if (retried) {
      setFailed(true);
      return;
    }
    await ensureFreshSession();
    setRetried(true);
  }

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'bg-surface-soft text-body-sm text-muted-foreground flex min-h-24 items-center justify-center rounded-2xl p-4 text-center',
          className,
        )}
      >
        {t.learning.subtopic.materials.imageError}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- the file needs the session cookie, which the Next.js image optimizer does not send
    <img
      src={retried ? `${base}?retry=1` : base}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => void handleError()}
      // `self-start`: у flex-колонці картинка має тримати власну ширину, а не розтягуватись на картку.
      className={cn('h-auto w-auto max-w-full self-start object-contain', className)}
    />
  );
}
