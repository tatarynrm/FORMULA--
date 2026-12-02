/**
 * Плавно прокручує елемент на сторінці в поле зору й переносить на нього фокус клавіатури (щоб
 * елемент прийняв фокус, йому потрібен `tabIndex={-1}`). Враховує налаштування відвідувача "зменшити рух".
 */
export function scrollToElement(id: string): void {
  const element = document.getElementById(id);
  if (!element) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  element.focus({ preventScroll: true });
}
