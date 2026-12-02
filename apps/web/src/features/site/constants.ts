import type { SiteContent } from '@formula/shared';

/** Id якорів мають збігатися з `id` відповідної секції лендінгу. */
export const SECTION_IDS = {
  advantages: 'advantages',
  about: 'about',
  formats: 'formats',
  trial: 'trial',
  reviews: 'reviews',
  faq: 'faq',
  contacts: 'contacts',
} as const;

export interface SiteNavItem {
  id: string;
  label: string;
  href: string;
}

/** Меню в header; назви можна редагувати, якорі зафіксовані дизайном. */
export function buildSiteNav(labels: SiteContent['header']): SiteNavItem[] {
  return (['advantages', 'about', 'formats', 'reviews', 'contacts'] as const).map((key) => ({
    id: SECTION_IDS[key],
    label: labels[key],
    href: `/#${SECTION_IDS[key]}`,
  }));
}
