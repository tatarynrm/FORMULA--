import type { AuthSession, ChangePasswordInput, LoginInput, RegisterInput } from '@formula/shared';

import { apiFetch } from '@/lib/api-client';

// Самі auth endpoints не повинні запускати тихий refresh (401 там це справжня відповідь).
export const authApi = {
  login: (input: LoginInput) =>
    apiFetch<AuthSession>('/auth/login', { method: 'POST', body: input, skipRefresh: true }),

  register: (input: RegisterInput) =>
    apiFetch<AuthSession>('/auth/register', { method: 'POST', body: input, skipRefresh: true }),

  logout: () => apiFetch<null>('/auth/logout', { method: 'POST', skipRefresh: true }),

  /** Завершує всі інші сесії й лишає цей пристрій увійденим (api ставить свіжі cookie). */
  changePassword: (input: ChangePasswordInput) =>
    apiFetch<AuthSession>('/auth/password', { method: 'PUT', body: input }),

  requestPasswordReset: (email: string) =>
    apiFetch<{ accepted: true }>('/auth/password/forgot', {
      method: 'POST',
      body: { email },
      skipRefresh: true,
    }),

  resetPassword: (token: string, newPassword: string) =>
    apiFetch<{ reset: true }>('/auth/password/reset', {
      method: 'POST',
      body: { token, newPassword },
      skipRefresh: true,
    }),

  /** Поточний користувач. 401 спершу пробує оновити сесію, а тоді вже падає по-справжньому. */
  me: () => apiFetch<AuthSession>('/auth/me'),
};
