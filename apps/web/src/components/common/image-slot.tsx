import { cn } from '@/lib/utils';

interface ImageSlotProps {
  className?: string;
  /** Доступний підпис зображення, яке тут буде. */
  label?: string;
}

/** Порожня рамка, що резервує місце під фото (у Figma це плоскі блоки). */
export function ImageSlot({ className, label }: ImageSlotProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn('bg-surface-soft aspect-square w-full rounded-3xl', className)}
    />
  );
}
