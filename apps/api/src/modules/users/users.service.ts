import type { AdminLevel, AuthUser } from '@formula/shared';
import { Injectable } from '@nestjs/common';

import type { CreateUserInput, UserRecord } from './user.types.js';
import { UsersRepository } from './users.repository.js';

/**
 * Перетворює внутрішній запис у публічну форму (без хеша пароля). Рядок користувача нічого не каже
 * про права адміна, тож викликач передає рівень, який отримав від модуля access (`null` = студент).
 */
export function toAuthUser(user: UserRecord, adminLevel: AdminLevel | null): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    surname: user.surname,
    role: adminLevel ? 'admin' : 'student',
    adminLevel,
    onboardingCompleted: user.onboardingCompleted,
    avatarFileId: user.avatarFileId,
    hasPassword: user.passwordHash !== null,
    createdAt: user.createdAt.toISOString(),
  };
}

@Injectable()
export class UsersService {
  constructor(private readonly repository: UsersRepository) {}

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.repository.findByEmail(email);
  }

  findById(id: string): Promise<UserRecord | null> {
    return this.repository.findById(id);
  }

  create(input: CreateUserInput): Promise<UserRecord> {
    return this.repository.create(input);
  }

  findByGoogleId(googleId: string): Promise<UserRecord | null> {
    return this.repository.findByGoogleId(googleId);
  }

  linkGoogle(id: string, googleId: string): Promise<void> {
    return this.repository.linkGoogle(id, googleId);
  }

  markLoggedIn(id: string): Promise<void> {
    return this.repository.touchLastLogin(id);
  }

  updateNames(id: string, name: string, surname: string): Promise<void> {
    return this.repository.updateNames(id, name, surname);
  }

  updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    return this.repository.updatePasswordHash(id, passwordHash);
  }

  createPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    return this.repository.createPasswordResetToken(userId, tokenHash, expiresAt);
  }

  consumePasswordResetToken(tokenHash: string): Promise<string | null> {
    return this.repository.consumePasswordResetToken(tokenHash);
  }

  revokePasswordResetTokens(userId: string): Promise<void> {
    return this.repository.revokePasswordResetTokens(userId);
  }
}
