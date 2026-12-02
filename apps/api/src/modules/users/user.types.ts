/**
 * Рядок таблиці `users` разом із профілем. Користувач не несе привілеїв: чи є хтось адміном,
 * визначає таблиця `admins` (див. модуль access), а не цей рядок.
 */
export interface UserRow {
  id: string;
  email: string;
  name: string;
  surname: string;
  /** `null` для акаунта, створеного через Google, який ще не задав пароль. */
  password_hash: string | null;
  google_id: string | null;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
  /** З `LEFT JOIN user_profiles`. */
  onboarding_completed_at: Date | null;
  avatar_file_id: string | null;
}

/** Внутрішня модель користувача. Містить хеш пароля, тому її не можна віддавати клієнтам. */
export interface UserRecord {
  id: string;
  email: string;
  name: string;
  surname: string;
  passwordHash: string | null;
  googleId: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  onboardingCompleted: boolean;
  avatarFileId: string | null;
}

export interface CreateUserInput {
  email: string;
  name: string;
  surname: string;
  /** `null`, коли акаунт створено через Google. */
  passwordHash: string | null;
  googleId?: string;
}
