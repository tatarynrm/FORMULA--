import type { SiteContent } from '@formula/shared';

/** Anchor ids must match the `id` of the corresponding landing section. */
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

/** The header menu; its labels are editable, the anchors are fixed by the design. */
export function buildSiteNav(labels: SiteContent['header']): SiteNavItem[] {
  return (['advantages', 'about', 'formats', 'reviews', 'contacts'] as const).map((key) => ({
    id: SECTION_IDS[key],
    label: labels[key],
    href: `/#${SECTION_IDS[key]}`,
  }));
}
