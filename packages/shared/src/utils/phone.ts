import { TELEGRAM_USERNAME_PATTERN } from '../constants/index.js';

/**
 * Українські номери телефонів, завжди в одному записі: `+380 98 938 55 85`
 * (код країни, 2-цифровий код оператора, далі 3 + 2 + 2 цифри).
 */

/** Єдина прийнята форма запису. Код оператора ніколи не починається з 0. */
export const UA_PHONE_PATTERN = /^\+380 [1-9]\d \d{3} \d{2} \d{2}$/;

/** Приклад для показу, для плейсхолдерів і підказок. */
export const UA_PHONE_EXAMPLE = '+380 98 938 55 85';

/** Цифри після коду країни: код оператора (2) + номер (7). */
const NATIONAL_LENGTH = 9;

/** Цифри номера в тому вигляді, як їх вводять люди: без коду країни й без початкового 0. */
function nationalDigits(input: string): string {
  const digits = input.replace(/\D/g, '');
  let national = digits;
  if (digits.startsWith('380')) national = digits.slice(3);
  else if (digits.length === NATIONAL_LENGTH + 1 && digits.startsWith('0'))
    national = digits.slice(1);
  // Початковий 0 це магістральний префікс ("098 ..."), а не частина коду оператора.
  while (national.startsWith('0')) national = national.slice(1);
  return national.slice(0, NATIONAL_LENGTH);
}

/** `989385585` -> `+380 98 938 55 85`; якщо цифр менше, повертає початок номера. Порожнє лишається порожнім. */
function formatNational(national: string): string {
  if (national === '') return '';
  const groups = [
    national.slice(0, 2),
    national.slice(2, 5),
    national.slice(5, 7),
    national.slice(7, 9),
  ];
  return `+380 ${groups.filter((group) => group !== '').join(' ')}`;
}

/**
 * Текст поля телефону, поки людина друкує або вставляє: що б вона не ввела, воно приймає вигляд
 * `+380 98 938 55 85` наскільки вистачає цифр. Розуміє `0989385585`, `380989385585`,
 * `+380 (98) 938-55-85` і подібне.
 */
export function formatUkrainianPhoneInput(input: string): string {
  return formatNational(nationalDigits(input));
}

/**
 * Повний український номер у канонічному вигляді `+380 98 938 55 85` або `null`, якщо вхід не є
 * саме таким номером: `380989385585`, `0989385585` і `989385585` підходять, хай навколо них будуть
 * пробіли, дефіси чи дужки; номер іншої довжини чи країни або неможливий код оператора не підходять
 * (нічого не обрізаємо і не вгадуємо).
 */
export function normalizeUkrainianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  let national: string;
  if (digits.length === NATIONAL_LENGTH + 3 && digits.startsWith('380')) national = digits.slice(3);
  else if (digits.length === NATIONAL_LENGTH + 1 && digits.startsWith('0'))
    national = digits.slice(1);
  else if (digits.length === NATIONAL_LENGTH) national = digits;
  else return null;

  const formatted = formatNational(national);
  return UA_PHONE_PATTERN.test(formatted) ? formatted : null;
}

/**
 * Нікнейм у Telegram у тому вигляді, як його пишуть люди (`@name`, `name`, `t.me/name`, `https://t.me/name`),
 * без значка @, або `null`, якщо це не коректне ім'я користувача.
 */
export function normalizeTelegramUsername(input: string): string | null {
  const username = input
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?(t|telegram)\.me\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
  return TELEGRAM_USERNAME_PATTERN.test(username) ? username : null;
}
