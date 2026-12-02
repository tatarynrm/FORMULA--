'use client';

import { Clock } from 'lucide-react';
import { useEffect, useEffectEvent } from 'react';

import { cn } from '@/lib/utils';
import { t } from '@/locales';

import { TIMER_WARNING_SECONDS } from '../../constants';
import { useRemainingSeconds } from '../../hooks/use-remaining-seconds';
import { formatClock } from '../../utils/time';

interface AttemptTimerProps {
  /** Коли спроба закінчується (ISO, серверний годинник). */
  deadlineAt: string;
  /** Серверний годинник мінус годинник пристрою (мс), щоб неправильний годинник на пристрої не впливав на відлік. */
  clockOffsetMs: number;
  /** Викликається один раз, коли відлік доходить до нуля (і одразу, якщо дедлайн уже минув). */
  onExpire: () => void;
}

/**
 * Відлік спроби з часом (Figma "02:44"). Остання хвилина червоніє, про це повідомляється у ввічливому
 * live region (сам годинник не озвучується щосекунди), а на нулі спроба завершується.
 */
export function AttemptTimer({ deadlineAt, clockOffsetMs, onExpire }: AttemptTimerProps) {
  const copy = t.learning.attempt;
  const remaining = useRemainingSeconds(deadlineAt, clockOffsetMs) ?? 0;
  const expire = useEffectEvent(onExpire);

  useEffect(() => {
    if (remaining === 0) expire();
  }, [remaining]);

  const warning = remaining > 0 && remaining <= TIMER_WARNING_SECONDS;
  const message = remaining === 0 ? copy.timerOver : warning ? copy.timerWarning : '';

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span
        role="timer"
        aria-label={copy.timerLabel}
        className={cn(
          'text-body-lg flex items-center gap-2 font-bold tabular-nums',
          warning || remaining === 0 ? 'text-destructive' : 'text-primary',
        )}
      >
        <Clock className="size-5" aria-hidden />
        {formatClock(remaining)}
      </span>
      <p role="status" aria-live="polite" className="text-body-sm text-destructive font-medium">
        {message}
      </p>
    </div>
  );
}
