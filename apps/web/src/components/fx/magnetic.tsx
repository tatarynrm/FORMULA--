'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

interface MagneticProps {
  children: ReactNode;
  /** Яку частину відстані до курсора проходить елемент (0.3 це помітно, але не грубо). */
  strength?: number;
  className?: string;
}

const FINE_POINTER =
  '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

/**
 * Магнітний ефект: коли курсор підходить до кнопки, вона тягнеться за ним, а потім м'яко
 * повертається. На телефонах і для тих, хто просить менше руху, нічого не робить.
 */
export function Magnetic({ children, strength = 0.3, className }: MagneticProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || !window.matchMedia(FINE_POINTER).matches) return;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;

    const tick = () => {
      x += (targetX - x) * 0.16;
      y += (targetY - y) * 0.16;
      element.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      const settled = Math.abs(targetX - x) < 0.05 && Math.abs(targetY - y) < 0.05;
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const start = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      const dx = event.clientX - (box.left + box.width / 2);
      const dy = event.clientY - (box.top + box.height / 2);
      // Далі за цей радіус кнопка не реагує.
      const reach = Math.max(box.width, box.height) / 2 + 70;
      const near = Math.hypot(dx, dy) < reach;
      targetX = near ? dx * strength : 0;
      targetY = near ? dy * strength : 0;
      start();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
      element.style.transform = '';
    };
  }, [strength]);

  return (
    <div ref={ref} className={cn('inline-block will-change-transform', className)}>
      {children}
    </div>
  );
}
