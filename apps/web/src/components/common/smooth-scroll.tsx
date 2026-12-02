'use client';

import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { useEffect } from 'react';

/** Відстань над ціллю якоря, щоб липкий хедер її не перекривав. */
const ANCHOR_OFFSET = -112;

/**
 * Інерційна плавна прокрутка для публічного лендінгу (Lenis). Також перетворює посилання `/#section`,
 * що ведуть на поточну сторінку, на плавні прокрутки. Нічого не робить для тих, хто просить менше руху.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // A higher lerp reduces the lag between wheel input and the page position.
    const lenis = new Lenis({ autoRaf: true, lerp: 0.18, wheelMultiplier: 1.05 });

    // Radix блокує сторінку (`data-scroll-locked`), поки відкрите мобільне меню; на цей час ставимо Lenis на паузу.
    const lockObserver = new MutationObserver(() => {
      if (document.body.hasAttribute('data-scroll-locked')) lenis.stop();
      else lenis.start();
    });
    lockObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-scroll-locked'],
    });

    // Фаза capture: спрацьовує до обробника <Link> від Next, який пропускає навігацію при defaultPrevented.
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey
      )
        return;

      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href*="#"]');
      if (!link || link.target === '_blank') return;

      const url = new URL(link.href, window.location.href);
      if (
        url.origin !== window.location.origin ||
        url.pathname !== window.location.pathname ||
        !url.hash
      )
        return;

      const target = document.querySelector(url.hash);
      if (!target) return;

      event.preventDefault();
      lenis.scrollTo(target as HTMLElement, { offset: ANCHOR_OFFSET, duration: 0.9 });
      history.pushState(null, '', url.hash);
    };
    document.addEventListener('click', onClick, true);

    return () => {
      document.removeEventListener('click', onClick, true);
      lockObserver.disconnect();
      lenis.destroy();
    };
  }, []);

  return null;
}
