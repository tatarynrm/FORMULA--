import { Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';
import type { CreateUserInput, UserRecord, UserRow } from './user.types.js';

function toRecord(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    surname: row.surname,
    passwordHash: row.password_hash,
    googleId: row.google_id,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    onboardingCompleted: row.onboarding_completed_at !== null,
    avatarFileId: row.avatar_file_id,
  };
}

/** Кожне читання приєднує профіль, тож прапорець онбордингу й аватар відомі завжди. */
const SELECT_USER = `
  SELECT u.*, p.onboarding_completed_at, p.avatar_file_id
  FROM users u
  LEFT JOIN user_profiles p ON p.user_id = u.id`;

@Injectable()
export class UsersRepository {
  constructor(private readonly database: DatabaseService) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const row = await this.database.queryOne<UserRow>(`${SELECT_USER} WHERE u.email = $1`, [email]);
    return row ? toRecord(row) : null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const row = await this.database.queryOne<UserRow>(`${SELECT_USER} WHERE u.id = $1`, [id]);
    return row ? toRecord(row) : null;
  }

  /** Кидає pg unique violation (23505), якщо email уже зареєстровано. */
  async create(input: CreateUserInput): Promise<UserRecord> {
    const inserted = await this.database.queryOne<{ id: string }>(
      `INSERT INTO users (email, name, surname, password_hash, google_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [input.email, input.name, input.surname, input.passwordHash, input.googleId ?? null],
    );
    const created = inserted ? await this.findById(inserted.id) : null;
    if (!created) {
      throw new Error('INSERT INTO users returned no row');
    }
    return created;
  }

  async findByGoogleId(googleId: string): Promise<UserRecord | null> {
    const row = await this.database.queryOne<UserRow>(`${SELECT_USER} WHERE u.google_id = $1`, [
      googleId,
    ]);
    return row ? toRecord(row) : null;
  }

  /** Прив'язує наявний акаунт (знайдений за email) до Google-акаунта, з якого ввійшли. */
  async linkGoogle(id: string, googleId: string): Promise<void> {
    await this.database.query('UPDATE users SET google_id = $2 WHERE id = $1', [id, googleId]);
  }

  async touchLastLogin(id: string): Promise<void> {
    await this.database.query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);
  }

  async updateNames(id: string, name: string, surname: string): Promise<void> {
    await this.database.query('UPDATE users SET name = $2, surname = $3 WHERE id = $1', [
      id,
      name,
      surname,
    ]);
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.database.query('UPDATE users SET password_hash = $2 WHERE id = $1', [
      id,
      passwordHash,
    ]);
  }

  async createPasswordResetToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.database.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [userId]);
    await this.database.query(
      'INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
      [tokenHash, userId, expiresAt],
    );
  }

  async consumePasswordResetToken(tokenHash: string): Promise<string | null> {
    const row = await this.database.queryOne<{ user_id: string }>(
      `UPDATE password_reset_tokens SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       RETURNING user_id`,
      [tokenHash],
    );
    return row?.user_id ?? null;
  }

  async revokePasswordResetTokens(userId: string): Promise<void> {
    await this.database.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [userId]);
  }
}
