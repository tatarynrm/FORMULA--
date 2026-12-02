import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { t } from '@/locales';

interface PageBackHeaderProps {
  title: string;
  /** Приглушений рядок під заголовком (наприклад, тема, до якої належить тест). */
  subtitle?: string;
  /** Показує стрілку назад, що веде сюди. */
  backHref?: string;
  /** Показує стрілку назад, яка виконує це замість навігації (щоб підтверджувати вихід з тесту). */
  onBack?: () => void;
  backLabel?: string;
  /** Елементи керування праворуч. */
  actions?: ReactNode;
  className?: string;
}

const ARROW_CLASS = 'text-foreground hover:text-primary shrink-0 rounded-full transition-colors';

/** Рядок заголовка екранів навчання (Figma "title-bar"): стрілка назад, заголовок, підзаголовок і дії. */
export function PageBackHeader({
  title,
  subtitle,
  backHref,
  onBack,
  backLabel = t.learning.common.back,
  actions,
  className,
}: PageBackHeaderProps) {
  return (
    <header className={cn('flex flex-wrap items-center justify-between gap-4', className)}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label={backLabel} className={ARROW_CLASS}>
            <ChevronLeft className="size-7" aria-hidden />
          </button>
        ) : backHref ? (
          <Link href={backHref} aria-label={backLabel} className={ARROW_CLASS}>
            <ChevronLeft className="size-7" aria-hidden />
          </Link>
        ) : null}
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-title text-foreground break-words">{title}</h1>
          {subtitle ? <p className="text-body-sm text-muted-foreground">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}
