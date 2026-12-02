'use client';

import type { RealtimeEvent, RealtimeEventType } from '@formula/shared';
import { useContext, useEffect, useRef } from 'react';

import { RealtimeContext } from '../realtime-provider';

type EventOf<T extends RealtimeEventType> = Extract<RealtimeEvent, { type: T }>;

/**
 * Викликає `handler` для кожної надісланої події заданого типу, поки компонент змонтований.
 * Завжди береться найновіший handler, тож він може вільно замикатися на стан. Поза
 * `RealtimeProvider` (публічні сторінки) нічого не робить.
 */
export function useRealtimeEvent<T extends RealtimeEventType>(
  type: T,
  handler: (event: EventOf<T>) => void,
): void {
  const context = useContext(RealtimeContext);
  const latest = useRef(handler);

  useEffect(() => {
    latest.current = handler;
  });

  useEffect(() => {
    if (!context) return;
    return context.subscribe((event) => {
      if (event.type === type) latest.current(event as EventOf<T>);
    });
  }, [context, type]);
}

/** Чи відкритий живий потік (для невеликої підказки "офлайн" у чаті). */
export function useRealtimeConnected(): boolean {
  return useContext(RealtimeContext)?.connected ?? false;
}
