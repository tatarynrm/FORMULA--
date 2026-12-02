export type TextPart =
  { kind: 'text'; value: string } | { kind: 'link'; value: string; href: string };

const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"'«»]+/gi;
/** Розділові знаки, якими зазвичай закінчується речення, а не частина адреси. */
const TRAILING = /[.,;:!?)\]]+$/;

/**
 * Розбиває повідомлення на звичайний текст і посилання, щоб текст виводився як текст (ніколи як
 * html), а адреси ставали якорями. До посилань без схеми додається `https://`.
 */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let cursor = 0;

  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index;
    let value = match[0].replace(TRAILING, '');
    // Закриваючу дужку лишаємо, якщо адреса відкривала таку саму: "(https://a.b/c)" проти "https://a.b/c(d)".
    const opened = (value.match(/\(/g) ?? []).length;
    const closed = (value.match(/\)/g) ?? []).length;
    if (match[0][value.length] === ')' && opened > closed) value += ')';

    if (start > cursor) parts.push({ kind: 'text', value: text.slice(cursor, start) });
    parts.push({
      kind: 'link',
      value,
      href: /^https?:\/\//i.test(value) ? value : `https://${value}`,
    });
    cursor = start + value.length;
  }

  if (cursor < text.length) parts.push({ kind: 'text', value: text.slice(cursor) });
  return parts;
}
