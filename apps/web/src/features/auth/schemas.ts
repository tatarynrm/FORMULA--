import { AUTH } from '@formula/shared';
import { z } from 'zod';

import { t } from '@/locales';

// Схеми форм повторюють правила api з `@formula/shared` (ті самі ліміти через `AUTH`),
// але мають українські повідомлення про помилки зі словника та поля лише для UI.
const { validation } = t.auth;

const emailField = z.string().trim().toLowerCase().pipe(z.email(validation.emailInvalid));

const passwordField = z
  .string()
  .min(AUTH.PASSWORD_MIN_LENGTH, validation.passwordMin)
  .max(AUTH.PASSWORD_MAX_LENGTH, validation.passwordMax);

/** Форма входу = payload api + прапорець "запам'ятати мене" лише для UI (до api не йде). */
export const loginFormSchema = z.object({
  email: emailField,
  password: passwordField,
  rememberMe: z.boolean(),
});

/** Форма реєстрації = payload api + чекбокс умов (лише UI, має бути відмічений). */
export const registerFormSchema = z.object({
  name: z.string().trim().min(2, validation.nameMin).max(100, validation.nameMax),
  surname: z.string().trim().min(2, validation.surnameMin).max(100, validation.surnameMax),
  email: emailField,
  password: passwordField,
  acceptTerms: z.boolean().refine((value) => value, { message: t.auth.acceptTermsRequired }),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type RegisterFormValues = z.infer<typeof registerFormSchema>;
