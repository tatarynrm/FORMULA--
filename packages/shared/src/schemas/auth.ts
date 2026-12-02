import { z } from 'zod';

import { ADMIN_LEVELS, AUTH, USER_ROLES } from '../constants/index.js';

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

const passwordSchema = z.string().min(AUTH.PASSWORD_MIN_LENGTH).max(AUTH.PASSWORD_MAX_LENGTH);

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const registerSchema = z.object({
  name: z.string().trim().min(AUTH.NAME_MIN_LENGTH).max(AUTH.NAME_MAX_LENGTH),
  surname: z.string().trim().min(AUTH.SURNAME_MIN_LENGTH).max(AUTH.SURNAME_MAX_LENGTH),
  email: emailSchema,
  password: passwordSchema,
});

/** Користувач у вигляді, який бачать клієнти. Ніколи не містить хеш пароля. */
export const authUserSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  surname: z.string(),
  role: z.enum(USER_ROLES),
  /** Заповнюється лише для адмінів. */
  adminLevel: z.enum(ADMIN_LEVELS).nullable(),
  /** False, доки студент не завершить (або не пропустить) крок «розкажи про себе». */
  onboardingCompleted: z.boolean(),
  /** Завантажений аватар, відкривається за `/api/files/:id`. */
  avatarFileId: z.uuid().nullable(),
  /** False для акаунта, створеного через Google, який ще не задав пароль. */
  hasPassword: z.boolean(),
  createdAt: z.string(),
});

/** Тіло відповідей login, register, refresh і me. Token ходять лише в httpOnly cookies. */
export const authSessionSchema = z.object({
  user: authUserSchema,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type AuthUser = z.infer<typeof authUserSchema>;
export type AuthSession = z.infer<typeof authSessionSchema>;

export interface JwtPayload {
  sub: string;
  type: 'access' | 'refresh';
  /** Id refresh token (збігається з `refresh_tokens.id`); в access token його немає. */
  jti?: string;
}
