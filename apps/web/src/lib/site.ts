import { t } from '@/locales';

import { env } from './env';

/** Канонічний публічний origin, без слеша в кінці. У production задай `NEXT_PUBLIC_SITE_URL`. */
export const SITE_URL = env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');

export const SITE_NAME = t.brand.name;

/** Публічні сторінки, які пошуковики мають індексувати. Решта це `noindex` або закрита. */
export const INDEXABLE_PATHS = ['/', '/privacy'] as const;

export function absoluteUrl(path = '/'): string {
  return `${SITE_URL}${path}`;
}
