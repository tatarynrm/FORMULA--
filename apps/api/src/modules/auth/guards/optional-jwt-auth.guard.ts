import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { JWT_ACCESS_STRATEGY } from '../strategies/jwt-access.strategy.js';

/**
 * Пропускає всіх. Валідний access token заповнює `request.user`; відсутній, прострочений або підроблений
 * лишає там `null`, тож один handler може обслуговувати і гостя, і користувача, що увійшов.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard(JWT_ACCESS_STRATEGY) {
  override handleRequest<TUser>(_error: unknown, user: TUser | false): TUser | null {
    return user || null;
  }
}
