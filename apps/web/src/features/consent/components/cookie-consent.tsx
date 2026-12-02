'use client';

import { CookieBanner } from './cookie-banner';
import { CookiePreferences } from './cookie-preferences';

/** Монтується один раз на весь застосунок (providers): повідомлення і діалог налаштувань, який воно відкриває. */
export function CookieConsent() {
  return (
    <>
      <CookieBanner />
      <CookiePreferences />
    </>
  );
}
