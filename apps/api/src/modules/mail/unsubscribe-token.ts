import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Доказ, що посилання відписки створили ми саме для цієї людини. Підписується ключем, похідним
 * від серверного секрету, тож нічого не зберігається, а посилання ніколи не спливає (старий лист
 * має продовжувати працювати).
 */
function sign(secret: string, userId: string): string {
  return createHmac('sha256', secret).update(`email-unsubscribe:${userId}`).digest('base64url');
}

export function createUnsubscribeToken(secret: string, userId: string): string {
  return sign(secret, userId);
}

export function isValidUnsubscribeToken(secret: string, userId: string, token: string): boolean {
  const expected = Buffer.from(sign(secret, userId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
