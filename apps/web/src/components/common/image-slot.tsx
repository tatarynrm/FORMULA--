'use client';

import { type CSSProperties, useCallback } from 'react';

import { siteMediaUrl } from '@/lib/files';
import { cn } from '@/lib/utils';

/* eslint-disable @next/next/no-img-element -- This media comes from the authenticated same-site API. */

interface ImageSlotProps {
  className?: string;
  style?: CSSProperties;
  /** Доступний підпис зображення. */
  label?: string;
  src?: string;
  /** Ширина фото поділена на висоту, щойно воно завантажилось: щоб рамка взяла ті самі пропорції. */
  onRatio?: (ratio: number) => void;
}

/**
 * Рамка під фото. Поки фото нема, це м'який градієнт із сіткою й блиском. Коли фото є, поверх нього
 * нічого не лежить, а рамка повторює його пропорції, тож нічого не обрізається.
 */
export function ImageSlot({ className, style, label, src, onRatio }: ImageSlotProps) {
  // Фото могло завантажитись ще до того, як ожив React, тоді події onLoad уже не буде.
  const measure = useCallback(
    (image: HTMLImageElement | null) => {
      if (image?.complete && image.naturalWidth > 0) {
        onRatio?.(image.naturalWidth / image.naturalHeight);
      }
    },
    [onRatio],
  );

  if (!src) {
    return (
      <div className={cn('fx-slot aspect-square w-full rounded-3xl', className)} style={style}>
        <div role="img" aria-label={label} className="size-full" />
      </div>
    );
  }

  return (
    <div
      className={cn('bg-surface-soft w-full overflow-hidden rounded-3xl', className)}
      style={style}
    >
      <img
        ref={measure}
        src={siteMediaUrl(src)}
        alt={label ?? ''}
        decoding="async"
        onLoad={(event) => measure(event.currentTarget)}
        className="size-full object-cover object-top"
      />
    </div>
  );
}
