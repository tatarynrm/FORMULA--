'use client';

import { useEffect, useState } from 'react';

import { useInView } from '@/hooks/use-in-view';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface CountUpProps {
  to: number;
  suffix?: string;
  /** Тривалість відліку в мс. */
  duration?: number;
  /** Затримка перед стартом відліку, в мс. */
  delay?: number;
  /** `view` чекає, поки число з'явиться у видимій області, `mount` стартує одразу. */
  trigger?: 'view' | 'mount';
  className?: string;
}

const easeOutCubic = (progress: number) => 1 - (1 - progress) ** 3;

/**
 * Число, що рахує від 0. Поки анімація не стартувала, показується справжнє число, тож
 * HTML із сервера (те, що читають пошукові системи) ніколи не каже «0+». Скрінрідери отримують його одразу.
 */
export function CountUp({
  to,
  suffix = '',
  duration = 1400,
  delay = 0,
  trigger = 'view',
  className,
}: CountUpProps) {
  const reducedMotion = useReducedMotion();
  const [ref, inView] = useInView<HTMLSpanElement>();
  const [value, setValue] = useState<number | null>(null);
  const active = trigger === 'mount' || inView;

  useEffect(() => {
    if (!active || reducedMotion) return;

    let frame = 0;
    const startedAt = performance.now() + delay;

    const tick = (now: number) => {
      const progress = Math.min(Math.max((now - startedAt) / duration, 0), 1);
      setValue(Math.round(to * easeOutCubic(progress)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, reducedMotion, to, duration, delay]);

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">
        {to}
        {suffix}
      </span>
      <span aria-hidden className="tabular-nums">
        {reducedMotion ? to : (value ?? to)}
        {suffix}
      </span>
    </span>
  );
}
