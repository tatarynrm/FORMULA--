'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { PageLoader } from './page-loader';

/** Якщо навігація так і не завершується (офлайн, помилка), лоадер здається після цього часу. */
const GIVE_UP_MS = 10_000;

/**
 * Показує центрований лоадер з логотипом від кліку по внутрішньому посиланню, доки нова
 * сторінка не відрендериться. Оверлей виводиться зі стану (`from === pathname`), тому зникає
 * в ту ж мить, як змінився маршрут, без effect для скидання.
 */
export function NavigationLoader() {
  const pathname = usePathname();
  const [leaving, setLeaving] = useState<string | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;

      const url = new URL(link.href, window.location.href);
      const sameSite = url.origin === window.location.origin;
      // Посилання лише з hash і посилання на поточну сторінку не навігують, тож чекати нічого.
      if (!sameSite || url.pathname === window.location.pathname) return;

      setLeaving(window.location.pathname);
    };

    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    if (leaving === null) return;
    const timer = setTimeout(() => setLeaving(null), GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  return leaving === pathname ? <PageLoader /> : null;
}
