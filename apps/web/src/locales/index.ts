import { chat } from './chat';
import { consent } from './consent';
import { contacts } from './contacts';
import { notifications } from './notifications';
import { siteContent } from './site-content';
import { testimonials } from './testimonials';
import { uk } from './uk';
import { video } from './video';

/**
 * Єдиний активний словник. Коли з'явиться i18n, замінити на вибір за локаллю.
 * Словники фіч, що лежать в окремих файлах, реєструються тут, по рядку на кожен.
 */
export const t = {
  ...uk,
  notifications,
  chat,
  contacts,
  testimonials,
  consent,
  siteContent,
  video,
} as const;

export type Dictionary = typeof t;
