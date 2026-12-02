'use client';

import { useEffect } from 'react';

import { t } from '@/locales';

/**
 * Редактори, що зараз мають незбережені зміни. Один спільний набір слухачів обслуговує всіх, тож
 * сторінка з кількома редакторами (підтема має опис і два тести) питає лише один раз.
 */
const dirtyEditors = new Set<symbol>();

function onBeforeUnload(event: BeforeUnloadEvent): void {
  event.preventDefault();
  // Деякі браузери показують діалог лише тоді, коли задано returnValue.
  event.returnValue = '';
}

/** Посилання всередині застосунку обробляє Next.js, тому браузер про них не питає. */
function onClick(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
  if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;

  const url = new URL(link.href, window.location.href);
  // Інші сайти покриває `beforeunload`; та сама сторінка (або hash) не є виходом.
  if (url.origin !== window.location.origin) return;
  if (url.pathname === window.location.pathname && url.search === window.location.search) return;

  if (!window.confirm(t.adminContent.unsaved.confirmLeave)) {
    event.preventDefault();
    // Не дає Next.js `Link` усе одно перейти (його обробник спрацьовує після цього capture-слухача).
    event.stopPropagation();
  }
}

function register(): () => void {
  const owner = Symbol('unsaved-editor');
  if (dirtyEditors.size === 0) {
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
  }
  dirtyEditors.add(owner);

  return () => {
    dirtyEditors.delete(owner);
    if (dirtyEditors.size === 0) {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    }
  };
}

/**
 * Попереджає, перш ніж незбережені правки втратяться: браузер питає при закритті чи перезавантаженні
 * вкладки (`beforeunload`), а клік по посиланню всередині застосунку теж спершу питає (у Next.js немає
 * хука, щоб заблокувати клієнтську навігацію). Кнопку "Назад" надійно перехопити не можна, тому видимий
 * індикатор "не збережено" біля кнопки збереження лишається головним сигналом.
 */
export function useUnsavedChangesWarning(dirty: boolean): void {
  useEffect(() => (dirty ? register() : undefined), [dirty]);
}
