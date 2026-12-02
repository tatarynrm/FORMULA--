import { normalizeTelegramUsername, normalizeUkrainianPhone } from '@formula/shared';

/**
 * `@Transform` для поля телефону. Номер так, як його пишуть люди (`0989385585`, `+380 (98) 938-55-85`),
 * перетворюється на `+380 98 938 55 85`. Порожнє значення означає "немає" (`null`). Усе, що не є повним
 * українським номером, лишається як введено, тож сусідня перевірка формату його відхиляє.
 */
export const toCanonicalPhone = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (trimmed === '') return null;
  return normalizeUkrainianPhone(trimmed) ?? trimmed;
};

/** `@Transform` для нікнейму Telegram: `@name`, `t.me/name` і `name` усі стають `name`; порожнє це `null`. */
export const toTelegramUsername = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (trimmed === '') return null;
  return normalizeTelegramUsername(trimmed) ?? trimmed;
};
