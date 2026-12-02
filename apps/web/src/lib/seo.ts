import type { Metadata } from 'next';

import { SITE_NAME } from './site';

interface PageMetadataInput {
  /** Заголовок сторінки без назви сайту: шаблон layout додає ` | Formula`. */
  title: string;
  description: string;
  /** Шлях сторінки на сайті, напр. `/privacy`. */
  path: string;
  /** `false` не пускає сторінку в canonical і sitemap (вхід, реєстрація). За замовчуванням `true`. */
  index?: boolean;
  /** Взяти `title` як є, без суфікса ` | Formula` (головна сторінка). */
  absoluteTitle?: boolean;
}

/**
 * Title, description, canonical, Open Graph і Twitter card однієї публічної сторінки.
 *
 * Next.js замінює об'єкт `openGraph` батька цілком, коли сторінка задає свій, тож кожна сторінка,
 * що його задає, мусить повторити locale, site name і url. Цей хелпер робить це в одному місці.
 * Картинку для прев'ю тут не задаємо: це файл `opengraph-image` / `twitter-image` поруч зі
 * сторінкою (apps/web/src/app/.../opengraph-image.png), який Next.js додає в теги.
 */
export function createPageMetadata({
  title,
  description,
  path,
  index = true,
  absoluteTitle = false,
}: PageMetadataInput): Metadata {
  const shareTitle = absoluteTitle ? title : `${title} | ${SITE_NAME}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    // Сторінки, які не індексуються, не мають canonical: він вказував би пошуковикам на сторінку,
    // якої власник не хоче бачити у видачі.
    ...(index ? { alternates: { canonical: path } } : {}),
    openGraph: {
      type: 'website',
      locale: 'uk_UA',
      siteName: SITE_NAME,
      url: path,
      title: shareTitle,
      description,
    },
    twitter: {
      card: 'summary_large_image',
      title: shareTitle,
      description,
    },
  };
}
