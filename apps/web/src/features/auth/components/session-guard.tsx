'use client';

import { useEffect, useRef } from 'react';

import { ApiClientError } from '@/lib/api-client';

import { useLogout } from '../hooks/use-auth-mutations';
import { useCurrentUser } from '../hooks/use-current-user';

/**
 * Відправляє відвідувача на /login, коли сесії вже немає (api уже пробувало її оновити).
 * Спершу викликає logout, щоб очистити залишкові cookie і proxy не відкинув назад.
 */
export function SessionGuard() {
  const { error } = useCurrentUser();
  const logout = useLogout();
  const handled = useRef(false);

  useEffect(() => {
    if (error instanceof ApiClientError && error.statusCode === 401 && !handled.current) {
      handled.current = true;
      logout.mutate();
    }
  }, [error, logout]);

  return null;
}
