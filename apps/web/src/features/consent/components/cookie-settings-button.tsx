'use client';

import { t } from '@/locales';

import { openSettings } from '../consent-store';

/** Текстова кнопка, що відкриває налаштування cookie: є у футері, щоб вибір можна було змінити будь-коли. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={openSettings} className={className}>
      {t.consent.settings.link}
    </button>
  );
}
