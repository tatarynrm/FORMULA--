import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

import { JWT_REFRESH_STRATEGY } from '../strategies/jwt-refresh.strategy.js';

/** Захищає endpoint refresh валідним refresh token, переданим у тілі запиту. */
@Injectable()
export class JwtRefreshGuard extends AuthGuard(JWT_REFRESH_STRATEGY) {}
