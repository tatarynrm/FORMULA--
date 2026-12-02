'use client';

import { useCallback, useState } from 'react';

import { describeApiError } from '../utils/api-error';

/**
 * Виконує запит із кнопки (опублікувати, видалити, перейменувати...) і зберігає помилку як українське
 * повідомлення, яке показується над сторінкою. Новий запуск дії очищає попереднє повідомлення.
 */
export function useActionNotice() {
  const [notice, setNotice] = useState<string | null>(null);

  const run = useCallback(
    async <T>(action: () => Promise<T>, fallback: string): Promise<T | undefined> => {
      setNotice(null);
      try {
        return await action();
      } catch (error) {
        setNotice(describeApiError(error, fallback));
        return undefined;
      }
    },
    [],
  );

  const clear = useCallback(() => setNotice(null), []);

  return { notice, run, setNotice, clear };
}
