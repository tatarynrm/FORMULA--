'use client';

import { useState } from 'react';

import { refreshSession } from '@/lib/api-client';
import { fileUrl } from '@/lib/files';
import { cn } from '@/lib/utils';
import { t } from '@/locales';

interface ChatImageProps {
  fileId: string;
  alt: string;
  className?: string;
  /** Викликається, коли картинка отримала розмір (список тримає позицію прокрутки на місці). */
  onLoad?: (image: HTMLImageElement) => void;
}

/**
 * Картинка, надіслана в чаті. Браузер тягне її з cookie сесії, яка могла прострочитись, поки сторінка
 * була відкрита: при невдалому завантаженні сесію оновлюють і картинку запитують ще раз, перш ніж
 * показати плитку з помилкою. Навмисно використано простий `<img>`: оптимізатор зображень Next.js
 * тягне віддалені файли без cookie.
 */
export function ChatImage({ fileId, alt, className, onLoad }: ChatImageProps) {
  const [retried, setRetried] = useState(false);
  const [failed, setFailed] = useState(false);
  const base = fileUrl(fileId);

  async function handleError() {
    if (retried) {
      setFailed(true);
      return;
    }
    await refreshSession();
    setRetried(true);
  }

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'bg-surface-soft text-body-sm text-muted-foreground flex min-h-24 min-w-40 items-center justify-center rounded-xl p-4 text-center',
          className,
        )}
      >
        {t.chat.thread.imageError}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- the file needs the session cookie, see above
    <img
      src={retried ? `${base}?retry=1` : base}
      alt={alt}
      decoding="async"
      onError={() => void handleError()}
      onLoad={(event) => onLoad?.(event.currentTarget)}
      className={cn('h-auto w-auto max-w-full object-contain', className)}
    />
  );
}
