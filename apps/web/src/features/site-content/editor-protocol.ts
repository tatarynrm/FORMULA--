import type { SiteSectionKey } from '@formula/shared';

/** Підпис повідомлень між редактором і сайтом у рамці (iframe), щоб чужі повідомлення ігнорувати. */
export const EDITOR_MESSAGE_SOURCE = 'site-editor';

/**
 * Порядок блоків такий, як на сторінці зверху вниз. `onPage: false` означає, що блок на сторінці
 * не видно (це дані для пошуковика), тому в ньому нема що підсвічувати.
 */
export const PAGE_ORDER: readonly { key: SiteSectionKey; onPage: boolean }[] = [
  { key: 'header', onPage: true },
  { key: 'hero', onPage: true },
  { key: 'keyNumbers', onPage: true },
  { key: 'advantages', onPage: true },
  { key: 'learningFormats', onPage: true },
  { key: 'aboutAuthor', onPage: true },
  { key: 'trialLessons', onPage: true },
  { key: 'resultsReviews', onPage: true },
  { key: 'faq', onPage: true },
  { key: 'social', onPage: true },
  { key: 'footer', onPage: true },
  { key: 'seo', onPage: false },
];
