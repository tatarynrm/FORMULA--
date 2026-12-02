'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { authApi } from '../api/auth-api';
import { PasswordInput } from './password-input';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const mutation = useMutation({ mutationFn: () => authApi.requestPasswordReset(email.trim()) });
  return (
    <form
      className="flex w-full flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <label className="flex flex-col gap-2 text-sm font-medium">
        Електронна пошта
        <Input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      {mutation.isSuccess ? (
        <p role="status" className="text-sm">
          Якщо обліковий запис із цією адресою існує, ми надіслали посилання для відновлення.
          Перевірте також папку «Спам».
        </p>
      ) : (
        <p className="text-muted-foreground text-sm">
          Введіть адресу, з якою реєструвалися. Надішлемо одноразове посилання для створення нового
          пароля.
        </p>
      )}
      {mutation.isError && (
        <p role="alert" className="text-destructive text-sm">
          Не вдалося надіслати запит. Спробуйте пізніше.
        </p>
      )}
      <Button type="submit" disabled={!email || mutation.isPending}>
        {mutation.isPending ? 'Надсилаємо…' : 'Надіслати посилання'}
      </Button>
      <Link className="text-primary text-center text-sm hover:underline" href="/login">
        Повернутися до входу
      </Link>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const mutation = useMutation({
    mutationFn: () => authApi.resetPassword(token, password),
    onSuccess: () => router.replace('/login?password=changed'),
  });
  return (
    <form
      className="flex w-full flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <label className="flex flex-col gap-2 text-sm font-medium">
        Новий пароль
        <PasswordInput
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        Повторіть пароль
        <PasswordInput
          autoComplete="new-password"
          required
          minLength={8}
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
      </label>
      {mutation.isError && (
        <p role="alert" className="text-destructive text-sm">
          Посилання недійсне або вже завершився його термін дії. Запросіть нове.
        </p>
      )}
      {password && confirmation && password !== confirmation && (
        <p className="text-destructive text-sm">Паролі не збігаються.</p>
      )}
      <Button
        type="submit"
        disabled={!token || password.length < 8 || password !== confirmation || mutation.isPending}
      >
        {mutation.isPending ? 'Зберігаємо…' : 'Зберегти новий пароль'}
      </Button>
    </form>
  );
}
