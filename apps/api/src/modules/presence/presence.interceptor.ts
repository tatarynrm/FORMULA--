import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Observable } from 'rxjs';

import { PresenceService } from './presence.service.js';

/**
 * Позначає користувача активним на кожному запиті, що пройшов guard з token (guard-и працюють
 * раніше за interceptor-и, тож `request.user` уже заповнений). Вихід не чіпаємо: він сам
 * записує, що користувач пішов, а touch, який змагається з ним, зробив би його онлайн після виходу.
 */
@Injectable()
export class PresenceInterceptor implements NestInterceptor {
  constructor(private readonly presence: PresenceService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request & { user?: { userId?: string } }>();
    const userId = request.user?.userId;

    if (userId && !request.path.endsWith('/auth/logout')) {
      // Без await: відповідь не має чекати на Redis чи базу.
      void this.presence.touch(userId);
    }
    return next.handle();
  }
}
