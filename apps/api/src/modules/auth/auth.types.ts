/**
 * Додається до `request.user`, коли стратегія access token перевірила token. Ролі тут навмисно
 * немає: token може бути 15-хвилинної давності, тому права завжди читаються з бази
 * (див. `AccessService`). Claim ролі всередині token лише підказка для веб-проксі.
 */
export interface RequestUser {
  userId: string;
}

/** Додається до `request.user`, коли стратегія refresh token перевірила token. */
export interface RefreshPrincipal {
  userId: string;
  tokenId: string;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  accessExpiresInMs: number;
  refreshExpiresInMs: number;
}
