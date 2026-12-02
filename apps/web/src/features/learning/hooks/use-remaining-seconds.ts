'use client';

import { useCallback, useSyncExternalStore } from 'react';

import { secondsUntil } from '../utils/time';

/** Відлік перераховується так часто, що досягає нуля в межах чверті секунди від дедлайну. */
const TICK_MS = 250;

function subscribe(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, TICK_MS);
  return () => window.clearInterval(timer);
}

// Runner рендериться лише в браузері (після завантаження спроби), тож серверного значення немає.
const getServerTick = () => 0;

/**
 * Секунди до `deadlineAt` (ISO) або `null`, якщо дедлайну немає. Час береться з годинника
 * пристрою з поправкою `clockOffsetMs` (годинник сервера мінус годинник пристрою, див. `clockOffsetMs` у
 * `utils/time`), тож пристрій, що йде на хвилини невпопад, усе одно рахує до серверного дедлайну.
 * Завжди міряє за годинником, тому фонова вкладка, яку браузер притормозив, наздоганяє.
 */
export function useRemainingSeconds(
  deadlineAt: string | null,
  clockOffsetMs: number,
): number | null {
  // Знімок це серверний час у тиках: викликач перерендерюється лише коли починається новий тік.
  const getTick = useCallback(
    () => Math.floor((Date.now() + clockOffsetMs) / TICK_MS),
    [clockOffsetMs],
  );
  const tick = useSyncExternalStore(subscribe, getTick, getServerTick);

  if (deadlineAt === null) return null;
  return secondsUntil(deadlineAt, tick * TICK_MS);
}
