import { cn } from '@/lib/utils';

interface MaskIconProps {
  /** Публічний шлях до SVG з Figma, напр. `/cabinet/icon-home.svg`. */
  src: string;
  className?: string;
}

/**
 * Рендерить SVG з Figma як маску із заливкою `currentColor`, щоб один файл можна було фарбувати
 * текстовими класами (`text-primary`, `text-muted-foreground`) для станів active, hover і disabled.
 */
export function MaskIcon({ src, className }: MaskIconProps) {
  const mask = `url(${src}) center / contain no-repeat`;

  return (
    <span
      aria-hidden
      className={cn('inline-block size-5 shrink-0 bg-current', className)}
      style={{ mask, WebkitMask: mask }}
    />
  );
}
