const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Id в адресі перевіряються тут, щоб помилково набраний показав "не знайдено", а не помилку api. */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
