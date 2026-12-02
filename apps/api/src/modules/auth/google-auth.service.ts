import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env.js';

/** Що Google повідомляє про людину після її згоди на вхід. */
export interface GoogleProfile {
  /** Стабільний id акаунта Google (`sub`). */
  id: string;
  email: string;
  emailVerified: boolean;
  givenName: string;
  familyName: string;
}

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

/**
 * OAuth 2.0 "authorization code" flow з Google на чистому `fetch`: будуємо url для згоди,
 * обмінюємо отриманий code на token, читаємо профіль. Callback url це сам api
 * (`<API_PUBLIC_URL>/api/auth/google/callback`), його треба зареєструвати в Google Cloud.
 */
@Injectable()
export class GoogleAuthService {
  private readonly logger = new Logger(GoogleAuthService.name);
  private readonly clientId: string | undefined;
  private readonly clientSecret: string | undefined;
  readonly callbackUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.clientId = config.get('GOOGLE_CLIENT_ID', { infer: true });
    this.clientSecret = config.get('GOOGLE_CLIENT_SECRET', { infer: true });
    this.callbackUrl = `${config.get('API_PUBLIC_URL', { infer: true })}/api/auth/google/callback`;

    if (this.enabled) this.logger.log(`Google sign-in: callback ${this.callbackUrl}`);
    else this.logger.warn('Google sign-in is off (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)');
  }

  get enabled(): boolean {
    return Boolean(this.clientId && this.clientSecret);
  }

  /** Куди відправити браузер. `state` повертається без змін і захищає від підроблених callback. */
  authorizationUrl(state: string): string {
    if (!this.clientId) throw this.unavailable();

    const url = new URL(AUTHORIZE_URL);
    url.searchParams.set('client_id', this.clientId);
    url.searchParams.set('redirect_uri', this.callbackUrl);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', state);
    url.searchParams.set('prompt', 'select_account');
    return url.toString();
  }

  /** Обмінює code з callback на профіль людини. Кидає помилку при будь-якому збої з боку Google. */
  async fetchProfile(code: string): Promise<GoogleProfile> {
    if (!this.clientId || !this.clientSecret) throw this.unavailable();

    const tokenResponse = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: this.callbackUrl,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenResponse.ok) {
      throw new Error(`Google token exchange failed (${tokenResponse.status})`);
    }
    const tokens = (await tokenResponse.json()) as { access_token?: unknown };
    if (typeof tokens.access_token !== 'string') {
      throw new Error('Google token exchange returned no access token');
    }

    const profileResponse = await fetch(USERINFO_URL, {
      headers: { authorization: `Bearer ${tokens.access_token}` },
    });
    if (!profileResponse.ok) {
      throw new Error(`Google userinfo failed (${profileResponse.status})`);
    }
    const raw = (await profileResponse.json()) as Record<string, unknown>;

    const id = raw['sub'];
    const email = raw['email'];
    if (typeof id !== 'string' || typeof email !== 'string') {
      throw new Error('Google userinfo is missing the account id or the email');
    }
    return {
      id,
      email: email.trim().toLowerCase(),
      emailVerified: raw['email_verified'] === true,
      givenName: typeof raw['given_name'] === 'string' ? raw['given_name'] : '',
      familyName: typeof raw['family_name'] === 'string' ? raw['family_name'] : '',
    };
  }

  private unavailable(): ServiceUnavailableException {
    return new ServiceUnavailableException('Google sign-in is not configured');
  }
}
