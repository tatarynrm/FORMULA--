// Лише серверна сторона: використовується серверними компонентами й server actions.
import { type SiteContent, type SiteContentOverrides, mergeSiteContent } from '@formula/shared';
import { cache } from 'react';

import { env } from '@/lib/env';

import { defaultSiteContent } from './defaults';

/** Найдовше, що може минати до появи збереженої зміни, коли миттєве оновлення не спрацювало. */
export const SITE_CONTENT_REVALIDATE_SECONDS = 30;
export const SITE_CONTENT_TAG = 'site-content';

/** У Docker веб-контейнер звертається до api напряму (`API_INTERNAL_URL`), а не через nginx. */
export function serverApiUrl(): string {
  return process.env.API_INTERNAL_URL || env.NEXT_PUBLIC_API_URL;
}

/** Поточні тексти. Кидає помилку, коли api не вдалося запитати. */
export const getSiteContentOrThrow = cache(async (): Promise<SiteContent> => {
  // Під час збірки Docker-образу api немає: сторінка збирається з типовими
  // текстами і підхоплює збережені при першій ревалідації.
  if (process.env.NEXT_PHASE === 'phase-production-build') return defaultSiteContent;

  const response = await fetch(`${serverApiUrl()}/site-content`, {
    next: { revalidate: SITE_CONTENT_REVALIDATE_SECONDS, tags: [SITE_CONTENT_TAG] },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Site content request failed (${response.status})`);

  const body = (await response.json()) as { data: SiteContentOverrides };
  return mergeSiteContent(defaultSiteContent, body.data);
});

/** Для header і footer, які мають рендеритись, навіть коли api лежить. */
export async function getSiteContent(): Promise<SiteContent> {
  try {
    return await getSiteContentOrThrow();
  } catch {
    return defaultSiteContent;
  }
}

/**
 * Для самої лендінг-сторінки. У production помилка передається далі: тоді Next.js і далі віддає
 * останню справну сторінку, а не кешує сторінку з типовими текстами. У розробці сторінка
 * відкривається з типовими, тож веб-застосунок працює без api.
 */
export function getLandingContent(): Promise<SiteContent> {
  return process.env.NODE_ENV === 'production' ? getSiteContentOrThrow() : getSiteContent();
}
