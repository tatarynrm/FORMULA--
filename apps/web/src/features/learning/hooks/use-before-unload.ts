'use client';

import { useEffect } from 'react';

/** Просить браузер підтвердити закриття чи перезавантаження вкладки, поки `active` дорівнює true. */
export function useBeforeUnload(active: boolean): void {
  useEffect(() => {
    if (!active) return;

    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Старіші браузери потребують повернутого значення, щоб показати запит.
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [active]);
}
