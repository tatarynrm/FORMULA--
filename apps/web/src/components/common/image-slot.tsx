import { cn } from '@/lib/utils';
import { siteMediaUrl } from '@/lib/files';

/* eslint-disable @next/next/no-img-element -- This media comes from the authenticated same-site API. */

interface ImageSlotProps {
  className?: string;
  /** Доступний підпис зображення, яке тут буде. */
  label?: string;
  src?: string;
}

/** Рамка, що резервує місце під фото. Замість плоского блоку це м'який градієнт із сіткою й блиском. */
export function ImageSlot({ className, label, src }: ImageSlotProps) {
  return (
    <div className={cn('fx-slot aspect-square w-full rounded-3xl', className)}>
      {src ? (
        <img
          src={siteMediaUrl(src)}
          alt={label ?? ''}
          className="size-full rounded-[inherit] object-cover"
        />
      ) : (
        <div role="img" aria-label={label} className="size-full" />
      )}
    </div>
  );
}
