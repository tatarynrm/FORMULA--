import type { Metadata } from 'next';

import { AuthCard } from '@/features/auth/components/auth-card';
import { ForgotPasswordForm } from '@/features/auth/components/password-recovery-form';

export const metadata: Metadata = { title: 'Відновлення пароля' };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      active="login"
      title="Відновлення пароля"
      subtitle="Надішлемо лист із безпечним посиланням для зміни пароля."
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
