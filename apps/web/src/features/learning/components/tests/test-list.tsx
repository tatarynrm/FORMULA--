'use client';

import type { StudentTestSummary } from '@formula/shared';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { LoadErrorState, PageLoading } from '../state-views';
import { TestCard } from './test-card';

interface TestListProps {
  tests: StudentTestSummary[] | undefined;
  isPending: boolean;
  isError: boolean;
  /** Поки вантажиться новий фільтр, список показує попередній результат. */
  isRefreshing?: boolean;
  onRetry: () => void;
  /** Сторінка, на якій стоїть список: runner і результати ведуть назад на неї. */
  origin: string;
  /** Показується, коли список завантажився, але порожній. */
  empty: ReactNode;
  variant?: 'list' | 'detailed';
}

/** Стани списку тестів: завантаження, помилка, порожній і заповнений. */
export function TestList({
  tests,
  isPending,
  isError,
  isRefreshing = false,
  onRetry,
  origin,
  empty,
  variant = 'list',
}: TestListProps) {
  if (isPending) return <PageLoading className="min-h-60" />;
  if (!tests) return isError ? <LoadErrorState onRetry={onRetry} /> : null;
  if (tests.length === 0) return <>{empty}</>;

  return (
    <ul
      aria-busy={isRefreshing}
      className={cn('flex flex-col gap-2 transition-opacity', isRefreshing && 'opacity-60')}
    >
      {tests.map((test) => (
        <li key={test.id}>
          <TestCard test={test} origin={origin} variant={variant} />
        </li>
      ))}
    </ul>
  );
}
