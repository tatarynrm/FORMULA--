import { AUTH_COOKIES } from '@formula/shared';

/** Cookie, що пам'ятає вибір відвідувача. Вона first-party, і скрипти можуть її читати навмисно. */
export const CONSENT_COOKIE = 'formula_consent';

/** Storage key of the «Показати вже перевірені» switch (admin, «Перевірка»). */
export const SHOW_REVIEWED_KEY = 'formula_show_reviewed';

/**
 * Підвищуй це, коли каталог або зміст категорії змінюється так, що відвідувачі мають підтвердити
 * вибір знову: усіх, чий збережений вибір має іншу версію, спитають ще раз.
 */
export const CONSENT_VERSION = 1;

/** Скільки пам'ятається вибір (пів року, звична верхня межа, яку радять регулятори). */
export const CONSENT_MAX_AGE_DAYS = 180;

/** Категорії, яким потрібне "так" від відвідувача, перш ніж щось із них може запуститись. */
export const OPTIONAL_CATEGORIES = ['analytics', 'marketing'] as const;

export type OptionalCategory = (typeof OPTIONAL_CATEGORIES)[number];
export type ConsentCategory = 'necessary' | OptionalCategory;

export interface CookieInfo {
  /** Назва cookie або ключа сховища. Призначення і тривалість лежать у `t.consent.cookies[id]`. */
  id: string;
  category: ConsentCategory;
  storage: 'cookie' | 'localStorage';
}

/**
 * Усе, що сайт зберігає в браузері відвідувача. Тримай це правдивим: цей список показують
 * відвідувачам, і він відображений у політиці конфіденційності (розділ "cookies").
 *
 * Щоб згодом додати аналітику чи рекламу: додай записи сюди (категорія `analytics` / `marketing`)
 * з їхніми текстами в `locales/consent.ts`, завантаж скрипт усередині `<ConsentGate category="analytics">`
 * і підніми `CONSENT_VERSION`. Тоді банер сам перейде з повідомлення на справжній вибір.
 */
export const COOKIE_CATALOG: readonly CookieInfo[] = [
  { id: AUTH_COOKIES.ACCESS, category: 'necessary', storage: 'cookie' },
  { id: AUTH_COOKIES.REFRESH, category: 'necessary', storage: 'cookie' },
  // Api ставить її лише поки триває вхід через Google.
  { id: 'oauth_state', category: 'necessary', storage: 'cookie' },
  { id: CONSENT_COOKIE, category: 'necessary', storage: 'cookie' },
  // Записується лише тоді, коли адмін вмикає перемикач.
  { id: SHOW_REVIEWED_KEY, category: 'necessary', storage: 'localStorage' },
];

/** Необов'язкові категорії, в яких справді щось є. Лише їх показують і про них питають. */
export const ACTIVE_OPTIONAL: readonly OptionalCategory[] = OPTIONAL_CATEGORIES.filter((category) =>
  COOKIE_CATALOG.some((item) => item.category === category),
);

/**
 * `notice`: існують лише строго необхідні cookie, тож вибирати нема з чого, і банер просто
 * інформує (цього закон і вимагає в такому випадку). `choice`: є щось необов'язкове,
 * тож відвідувач бачить "прийняти" / "відхилити" / "налаштувати" однакової ваги.
 */
export const CONSENT_MODE: 'notice' | 'choice' = ACTIVE_OPTIONAL.length > 0 ? 'choice' : 'notice';
