import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface SectionCardProps {
  /** Якір, щоб підказка могла прокрутити до цієї секції. */
  id?: string;
  /** `-1` дозволяє підказці після прокрутки перевести сюди фокус клавіатури. */
  tabIndex?: number;
  title: string;
  description?: string;
  /** Елементи керування праворуч у заголовку секції (кнопки, статус). */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Білий блок із заокругленням і заголовком: одна секція сторінки редактора (опис, матеріали, тести...). */
export function SectionCard({
  id,
  tabIndex,
  title,
  description,
  actions,
  children,
  className,
}: SectionCardProps) {
  return (
    <section
      id={id}
      tabIndex={tabIndex}
      className={cn(
        'bg-surface-raised border-input flex flex-col gap-4 rounded-3xl border p-4 outline-none md:p-6',
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-h3 text-foreground">{title}</h2>
          {description ? <p className="text-body-sm text-text-secondary">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </section>
  );
}
