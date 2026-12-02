import type { Metadata } from 'next';

import { AuthCard } from '@/features/auth/components/auth-card';
import { ResetPasswordForm } from '@/features/auth/components/password-recovery-form';

export const metadata: Metadata = { title: 'Новий пароль' };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthCard
      active="login"
      title="Створіть новий пароль"
      subtitle="Вкажіть новий пароль для свого облікового запису."
    >
      <ResetPasswordForm token={token ?? ''} />
    </AuthCard>
  );
}
