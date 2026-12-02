import { cn } from '@/lib/utils';

interface ImageSlotProps {
  className?: string;
  /** Доступний підпис зображення, яке тут буде. */
  label?: string;
}

/** Рамка, що резервує місце під фото. Замість плоского блоку це м'який градієнт із сіткою й блиском. */
export function ImageSlot({ className, label }: ImageSlotProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn('fx-slot aspect-square w-full rounded-3xl', className)}
    />
  );
}
