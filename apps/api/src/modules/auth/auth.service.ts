import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { type AdminLevel, type AuthUser, ERROR_CODES, type JwtPayload } from '@formula/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { parseDurationMs } from '../../common/utils/duration.js';
import { isUniqueViolation } from '../../common/utils/pg-errors.js';
import type { Env } from '../../config/env.js';
import { AccessService } from '../access/access.service.js';
import { MailService } from '../mail/mail.service.js';
import { PresenceService } from '../presence/presence.service.js';
import type { UserRecord } from '../users/user.types.js';
import { UsersService, toAuthUser } from '../users/users.service.js';
import type { SessionTokens } from './auth.types.js';
import type { GoogleProfile } from './google-auth.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';
import { RefreshTokensRepository } from './refresh-tokens.repository.js';

export interface AuthResult {
  user: AuthUser;
  tokens: SessionTokens;
}

@Injectable()
export class AuthService {
  private readonly accessTtlMs: number;
  private readonly refreshTtlMs: number;

  constructor(
    private readonly users: UsersService,
    private readonly access: AccessService,
    private readonly presence: PresenceService,
    private readonly passwords: PasswordService,
    private readonly refreshTokens: RefreshTokensRepository,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly mail: MailService,
  ) {
    this.accessTtlMs = parseDurationMs(this.config.get('JWT_ACCESS_TTL', { infer: true }));
    this.refreshTtlMs = parseDurationMs(this.config.get('JWT_REFRESH_TTL', { infer: true }));
  }

  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = dto.email;

    if (await this.users.findByEmail(email)) {
      throw this.emailTaken();
    }

    const passwordHash = await this.passwords.hash(dto.password);

    let user: UserRecord;
    try {
      user = await this.users.create({ email, name: dto.name, surname: dto.surname, passwordHash });
    } catch (error) {
      // Дві одночасні реєстрації з однією поштою: вирішує унікальний індекс.
      if (isUniqueViolation(error)) throw this.emailTaken();
      throw error;
    }

    await this.presence.touch(user.id);
    this.mail.sendWelcome(user);
    return this.startSession(user, randomUUID());
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.users.findByEmail(dto.email);

    // Завжди робимо одну перевірку scrypt, щоб невідомі email (і акаунти лише з Google без
    // пароля) коштували стільки ж часу, що й неправильні паролі.
    const hash = user?.passwordHash ?? (await this.passwords.getDummyHash());
    const passwordMatches = await this.passwords.verify(dto.password, hash);

    if (!user || !user.passwordHash || !passwordMatches) {
      throw new UnauthorizedException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid email or password',
      });
    }

    await this.users.markLoggedIn(user.id);
    await this.presence.touch(user.id);
    return this.startSession(user, randomUUID());
  }

  async requestPasswordReset(email: string): Promise<{ accepted: true }> {
    const user = await this.users.findByEmail(email);
    if (user) {
      const token = randomBytes(32).toString('base64url');
      const tokenHash = createHash('sha256').update(token).digest('hex');
      await this.users.createPasswordResetToken(
        user.id,
        tokenHash,
        new Date(Date.now() + 30 * 60_000),
      );
      this.mail.sendPasswordReset(user, token);
    }
    // Always return the same result so the endpoint does not reveal registered email addresses.
    return { accepted: true };
  }

  async resetPassword(token: string, newPassword: string): Promise<{ reset: true }> {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const userId = await this.users.consumePasswordResetToken(tokenHash);
    if (!userId) {
      throw new BadRequestException({
        code: ERROR_CODES.UNAUTHORIZED,
        message: 'Reset link is invalid or expired',
      });
    }
    const user = await this.users.findById(userId);
    if (!user) throw this.sessionExpired();
    await this.users.updatePasswordHash(userId, await this.passwords.hash(newPassword));
    await this.users.revokePasswordResetTokens(userId);
    await this.refreshTokens.revokeAllForUser(userId);
    this.mail.sendPasswordChanged(user);
    return { reset: true };
  }

  /**
   * Вхід через акаунт Google: акаунт, пов'язаний із цим Google id; інакше акаунт із тим самим
   * підтвердженим email, який зв'язується з ним; інакше новий акаунт без пароля.
   */
  async loginWithGoogle(profile: GoogleProfile): Promise<AuthResult & { isNew: boolean }> {
    if (!profile.emailVerified) {
      throw new UnauthorizedException({
        code: ERROR_CODES.UNAUTHORIZED,
        message: 'The Google account email is not verified',
      });
    }

    let user = await this.users.findByGoogleId(profile.id);
    let isNew = false;

    if (!user) {
      const sameEmail = await this.users.findByEmail(profile.email);
      if (sameEmail) {
        await this.users.linkGoogle(sameEmail.id, profile.id);
        user = sameEmail;
      } else {
        user = await this.users.create({
          email: profile.email,
          // Google може не прислати ім'я; локальна частина email краща за порожнє поле.
          name: profile.givenName.trim() || profile.email.split('@')[0] || 'Student',
          surname: profile.familyName.trim(),
          passwordHash: null,
          googleId: profile.id,
        });
        isNew = true;
        this.mail.sendWelcome(user);
      }
    }

    await this.users.markLoggedIn(user.id);
    await this.presence.touch(user.id);
    return { ...(await this.startSession(user, randomUUID())), isNew };
  }

  /**
   * Ротація refresh token: наданий token відкликається, а в тій самій родині видається нова пара.
   * Token, який уже було відкликано, означає повторне використання або крадіжку, тож гине вся родина.
   */
  async refresh(userId: string, tokenId: string): Promise<AuthResult> {
    const token = await this.refreshTokens.findById(tokenId);

    if (!token || token.userId !== userId) {
      throw this.sessionExpired();
    }

    if (token.revokedAt) {
      await this.refreshTokens.revokeFamily(token.familyId);
      throw this.sessionExpired();
    }

    const claimed = await this.refreshTokens.revokeIfActive(tokenId);
    if (!claimed) {
      await this.refreshTokens.revokeFamily(token.familyId);
      throw this.sessionExpired();
    }

    const user = await this.users.findById(userId);
    if (!user) {
      throw this.sessionExpired();
    }

    return this.startSession(user, token.familyId);
  }

  /** Завершує сесію за переданим refresh token. Невідомі token навмисно ігноруються. */
  async logout(tokenId: string | null): Promise<void> {
    if (!tokenId) return;

    const token = await this.refreshTokens.findById(tokenId);
    if (token) {
      await this.refreshTokens.revokeFamily(token.familyId);
      await this.presence.leave(token.userId);
    }
  }

  async getCurrentUser(userId: string): Promise<AuthUser> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw this.sessionExpired();
    }
    return toAuthUser(user, await this.getAdminLevel(user.id));
  }

  /**
   * Змінює пароль після перевірки поточного, завершує всі сесії (щоб украдена сесія теж загинула)
   * і знову авторизує поточний пристрій.
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthResult> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw this.sessionExpired();
    }

    // Акаунт Google без пароля встановлює перший пароль без поточного.
    if (user.passwordHash && !(await this.passwords.verify(currentPassword, user.passwordHash))) {
      // 400, а не 401: вебклієнт сприймає 401 як "сесія закінчилась" і зробив би refresh та повторив запит.
      throw new BadRequestException({
        code: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'The current password is wrong',
      });
    }

    await this.users.updatePasswordHash(userId, await this.passwords.hash(newPassword));
    await this.users.revokePasswordResetTokens(userId);
    await this.refreshTokens.revokeAllForUser(userId);
    this.mail.sendPasswordChanged(user);
    return this.startSession(user, randomUUID());
  }

  private async startSession(user: UserRecord, familyId: string): Promise<AuthResult> {
    const tokenId = randomUUID();

    await this.refreshTokens.create({
      id: tokenId,
      userId: user.id,
      familyId,
      expiresAt: new Date(Date.now() + this.refreshTtlMs),
    });

    // Claim ролі це лише підказка для веб-проксі; кожен захищений маршрут api читає права з бази даних.
    const adminLevel = await this.getAdminLevel(user.id);
    const accessPayload: JwtPayload & { role: string } = {
      sub: user.id,
      type: 'access',
      role: adminLevel ? 'admin' : 'student',
    };
    const refreshPayload: JwtPayload = { sub: user.id, type: 'refresh', jti: tokenId };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(accessPayload, {
        secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
        expiresIn: Math.floor(this.accessTtlMs / 1000),
      }),
      this.jwt.signAsync(refreshPayload, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
        expiresIn: Math.floor(this.refreshTtlMs / 1000),
      }),
    ]);

    return {
      user: toAuthUser(user, adminLevel),
      tokens: {
        accessToken,
        refreshToken,
        accessExpiresInMs: this.accessTtlMs,
        refreshExpiresInMs: this.refreshTtlMs,
      },
    };
  }

  /** `null` для студентів: адміном робить лише рядок у `admins`. */
  private async getAdminLevel(userId: string): Promise<AdminLevel | null> {
    return (await this.access.getContext(userId))?.adminLevel ?? null;
  }

  private emailTaken(): ConflictException {
    return new ConflictException({
      code: ERROR_CODES.EMAIL_TAKEN,
      message: 'This email is already registered',
    });
  }

  private sessionExpired(): UnauthorizedException {
    return new UnauthorizedException({
      code: ERROR_CODES.SESSION_EXPIRED,
      message: 'Session expired, please sign in again',
    });
  }
}
