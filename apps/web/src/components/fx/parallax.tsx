'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

interface ParallaxProps {
  children: ReactNode;
  /** Скільки пікселів зсуву на піксель прокрутки. Від'ємне значення рухає у протилежний бік. */
  speed?: number;
  className?: string;
}

/** Зсуває блок трохи повільніше чи швидше за сторінку, поки він на екрані. */
export function Parallax({ children, speed = 0.08, className }: ParallaxProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let frame = 0;
    let visible = false;

    const update = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const offset = box.top + box.height / 2 - window.innerHeight / 2;
      element.style.transform = `translate3d(0, ${(-offset * speed).toFixed(1)}px, 0)`;
    };
    const onScroll = () => {
      if (visible && !frame) frame = requestAnimationFrame(update);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        if (visible) update();
      },
      { rootMargin: '20% 0px' },
    );
    observer.observe(element);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
      element.style.transform = '';
    };
  }, [speed]);

  return (
    <div ref={ref} className={cn('will-change-transform', className)}>
      {children}
    </div>
  );
}
