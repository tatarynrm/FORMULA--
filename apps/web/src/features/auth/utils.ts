import { ERROR_CODES, type UserRole } from '@formula/shared';

import { ApiClientError } from '@/lib/api-client';
import { t } from '@/locales';

/** Сторінка після входу, коли `next` не просили. */
export function getHomePath(role: UserRole): string {
  return role === 'admin' ? '/admin' : '/cabinet';
}

/** Запитаний шлях після входу, лише якщо він лишається на цьому сайті (захист від open redirect). */
export function getSafeRedirect(next: string | null | undefined): string | undefined {
  if (next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')) {
    return next;
  }
  return undefined;
}

/** Перетворює помилку api на локалізоване повідомлення для форм авторизації. */
export function getAuthErrorMessage(error: unknown): string | null {
  if (!error) return null;
  if (!(error instanceof ApiClientError)) return t.auth.errors.generic;

  switch (error.code) {
    case ERROR_CODES.INVALID_CREDENTIALS:
      return t.auth.errors.invalidCredentials;
    case ERROR_CODES.EMAIL_TAKEN:
      return t.auth.errors.emailTaken;
    case ERROR_CODES.TOO_MANY_REQUESTS:
      return t.auth.errors.tooManyRequests;
    case ERROR_CODES.SERVICE_UNAVAILABLE:
      return t.errors.network;
    default:
      return t.auth.errors.generic;
  }
}
