import { env } from './env';

/**
 * Адреса завантаженого файлу (аватар, картинка питання, відео, документ). Api перевіряє
 * session cookie на кожен запит, тож це працює в `<img>`, `<video>` і посиланнях.
 */
export function fileUrl(fileId: string): string {
  return `${env.NEXT_PUBLIC_API_URL}/files/${fileId}`;
}

/** Media attached to public CMS content is served without login by the site-content API. */
export function siteMediaUrl(fileId: string): string {
  return `${env.NEXT_PUBLIC_API_URL}/site-content/media/${fileId}`;
}

/**
 * Адреса фото профілю, яке показується з ОПУБЛІКОВАНИМ відгуком. Відкрити його може будь-хто,
 * тож на лендингу воно працює і для відвідувачів без входу.
 */
export function testimonialAvatarUrl(testimonialId: string): string {
  return `${env.NEXT_PUBLIC_API_URL}/testimonials/${testimonialId}/avatar`;
}

const SIZE_UNITS = ['Б', 'КБ', 'МБ', 'ГБ'] as const;

/** `1536` -> `1,5 КБ`. */
export function formatFileSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < SIZE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = unit === 0 ? String(Math.round(value)) : value.toFixed(1).replace('.', ',');
  return `${rounded} ${SIZE_UNITS[unit]}`;
}
