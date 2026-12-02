'use client';

import { type CSSProperties, type ElementType, type ReactNode } from 'react';

import { useInView } from '@/hooks/use-in-view';
import { cn } from '@/lib/utils';

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Затримка в мс перед появою блоку (режим одного блоку). */
  delay?: number;
  /** Анімувати прямі дочірні елементи по черзі, а не сам блок. */
  group?: boolean;
  as?: ElementType;
}

/**
 * Плавно з'являється й піднімається, коли його контент прокручується у видиму область. Сама анімація
 * лежить у globals.css (`.reveal`, `[data-reveal-group]`), тож її пропускають ті, хто просить
 * менше руху, а без скриптів контент лишається видимим.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  group = false,
  as: Tag = 'div',
}: RevealProps) {
  const [ref, inView] = useInView<HTMLElement>();
  const style = delay ? ({ '--reveal-delay': `${delay}ms` } as CSSProperties) : undefined;

  return (
    <Tag
      ref={ref}
      data-visible={inView}
      {...(group ? { 'data-reveal-group': '' } : {})}
      style={style}
      className={cn(!group && 'reveal', className)}
    >
      {children}
    </Tag>
  );
}
