/**
 * `items` у порядку з `ids`; елементи, яких немає в списку, лишаються у своєму порядку після
 * перелічених. Потрібно, щоб показати новий порядок, поки сервер його ще не підтвердив.
 */
export function sortByIds<T extends { id: string }>(
  items: readonly T[],
  ids: readonly string[],
): T[] {
  const position = new Map(ids.map((id, index) => [id, index]));
  return [...items].sort(
    (left, right) =>
      (position.get(left.id) ?? Number.MAX_SAFE_INTEGER) -
      (position.get(right.id) ?? Number.MAX_SAFE_INTEGER),
  );
}
