'use client';

import type { ReactNode } from 'react';

import type { OptionalCategory } from '../constants';
import { useConsent } from '../hooks/use-consent';

interface ConsentGateProps {
  category: OptionalCategory;
  children: ReactNode;
  /** Показується, поки відвідувач не погодився (наприклад, кнопка "показати карту"). */
  fallback?: ReactNode;
}

/**
 * Рендерить дітей лише після згоди відвідувача на категорію. Обгортай у нього кожен скрипт
 * аналітики, рекламний піксель чи сторонній embed: до "так" нічого всередині не виконується,
 * не вантажиться і не ставить cookie, а при відкликанні вибору воно розмонтовується.
 *
 *   <ConsentGate category="analytics"><AnalyticsScript /></ConsentGate>
 */
export function ConsentGate({ category, children, fallback = null }: ConsentGateProps) {
  const { hasConsent } = useConsent();
  return <>{hasConsent(category) ? children : fallback}</>;
}
