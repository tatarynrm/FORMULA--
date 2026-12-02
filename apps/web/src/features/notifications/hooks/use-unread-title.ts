'use client';

import { useEffect } from 'react';

/** Префікс, який додає цей хук: "(3) " або "(99+) ". */
const PREFIX = /^\(\d+\+?\) /;

/**
 * Додає до заголовка документа кількість непрочитаних, як поштові клієнти, і тримає її
 * між переходами (Next підміняє заголовок метаданими кожної сторінки). Ідемпотентний, тож
 * два дзвіночки (десктопний і мобільний) можуть обидва його використовувати.
 */
export function useUnreadTitle(unread: number, badge: string): void {
  useEffect(() => {
    const label = unread > 0 ? `(${badge}) ` : '';

    const apply = () => {
      const next = label + document.title.replace(PREFIX, '');
      if (document.title !== next) document.title = next;
    };

    apply();
    // Next при навігації підміняє сам елемент <title>, тому стежимо за всім head.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, characterData: true, subtree: true });

    return () => {
      observer.disconnect();
      document.title = document.title.replace(PREFIX, '');
    };
  }, [unread, badge]);
}
