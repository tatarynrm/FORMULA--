/**
 * Зводить html до єдиного канонічного запису, щоб два тексти, які різняться лише тим, як записана
 * розмітка, порівнювались як рівні. Санітайзер api пише `<br />` та `<img ... />`, а редактор
 * пише `<br>` та `<img ...>`; без цього збережений опис знову виглядав би "зміненим".
 * Канонічну форму визначає парсер браузера. Поза браузером текст повертається як є.
 */
export function normalizeHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return html;
  return new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
}
