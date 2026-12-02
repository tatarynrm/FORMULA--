import type { Metadata } from 'next';

import { AuthCard } from '@/features/auth/components/auth-card';
import { LoginForm } from '@/features/auth/components/login-form';
import { getSafeRedirect } from '@/features/auth/utils';
import { createPageMetadata } from '@/lib/seo';
import { t } from '@/locales';

// Не індексується (див. auth layout), але люди діляться цими посиланнями, тож прев'ю важливе.
export const metadata: Metadata = createPageMetadata({
  title: t.auth.tabs.login,
  description: t.meta.login.description,
  path: '/login',
  index: false,
});

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; password?: string }>;
}) {
  const { next, error, password } = await searchParams;
  // Api відправляє браузер сюди з `?error=google`, коли вхід через Google не вдався.
  const notice =
    error === 'google'
      ? t.auth.errors.google
      : password === 'changed'
        ? 'Пароль оновлено. Увійдіть із новим паролем.'
        : null;

  return (
    <AuthCard active="login" title={t.auth.loginTitle} subtitle={t.auth.loginSubtitle}>
      <LoginForm redirectTo={getSafeRedirect(next)} notice={notice} />
    </AuthCard>
  );
}
