import { AUTH_COOKIES } from '@formula/shared';
import { JwtService } from '@nestjs/jwt';

/**
 * Визначає, чий bucket враховує запит. Студент, що увійшов, рахується за власним акаунтом,
 * тож цілий клас за одним шкільним IP не вичерпує спільний ліміт. Усі інші
 * (анонімні або з token, який прострочений чи підроблений) рахуються за IP-адресою, тому token
 * ніколи не береться на віру без перевірки підпису.
 */
export function createUserAwareTracker(accessSecret: string) {
  const jwt = new JwtService();

  return async (req: Record<string, unknown>): Promise<string> => {
    const cookies = req['cookies'] as Record<string, unknown> | undefined;
    const token = cookies?.[AUTH_COOKIES.ACCESS];

    if (typeof token === 'string') {
      try {
        const payload = await jwt.verifyAsync<{ sub?: unknown; type?: unknown }>(token, {
          secret: accessSecret,
        });
        if (payload.type === 'access' && typeof payload.sub === 'string') {
          return `user:${payload.sub}`;
        }
      } catch {
        // Прострочений чи підроблений: переходимо до адреси нижче.
      }
    }

    return `ip:${String(req['ip'] ?? 'unknown')}`;
  };
}
