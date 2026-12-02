'use client';

import { type CSSProperties, type ComponentPropsWithoutRef, type ElementType, useRef } from 'react';

import { cn } from '@/lib/utils';

type FxCardProps<T extends ElementType> = {
  as?: T;
  /** Максимальний нахил у градусах. 0 лишає тільки підсвітку. */
  tilt?: number;
} & Omit<ComponentPropsWithoutRef<T>, 'as'>;

/**
 * Картка, яку підсвічує курсор: світла пляма й рамка йдуть за мишею, а сама картка трохи
 * нахиляється. Стилі в landing-fx.css, там же вони вимикаються для сенсорних екранів і для тих,
 * хто просить менше руху.
 */
export function FxCard<T extends ElementType = 'article'>({
  as,
  tilt = 5,
  className,
  style,
  children,
  ...rest
}: FxCardProps<T>) {
  const Tag: ElementType = as ?? 'article';
  const ref = useRef<HTMLElement>(null);
  const frame = useRef(0);

  function handleMove(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse') return;
    const { clientX, clientY } = event;
    if (frame.current) return;

    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const element = ref.current;
      if (!element) return;
      const box = element.getBoundingClientRect();
      const x = clientX - box.left;
      const y = clientY - box.top;
      element.style.setProperty('--mx', `${x}px`);
      element.style.setProperty('--my', `${y}px`);
      if (tilt > 0) {
        element.style.setProperty('--ry', `${((x / box.width - 0.5) * tilt * 2).toFixed(2)}deg`);
        element.style.setProperty('--rx', `${(-(y / box.height - 0.5) * tilt * 2).toFixed(2)}deg`);
      }
    });
  }

  function handleEnter(event: React.PointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse') ref.current?.setAttribute('data-hover', '');
  }

  function handleLeave() {
    const element = ref.current;
    if (!element) return;
    element.removeAttribute('data-hover');
    element.style.removeProperty('--rx');
    element.style.removeProperty('--ry');
  }

  return (
    <Tag
      ref={ref}
      className={cn('fx-card', className)}
      style={style as CSSProperties}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...rest}
    >
      {children}
    </Tag>
  );
}
