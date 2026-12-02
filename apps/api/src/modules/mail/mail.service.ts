import { API_PREFIX } from '@formula/shared';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { Env } from '../../config/env.js';
import { type RenderedEmail, newsEmail, welcomeEmail } from './mail-templates.js';
import { MailRepository } from './mail.repository.js';
import { createUnsubscribeToken, isValidUnsubscribeToken } from './unsubscribe-token.js';

const RESEND_URL = 'https://api.resend.com';
/** Resend приймає до 100 листів в одному batch-запиті. */
const BATCH_SIZE = 100;
/** Resend дозволяє 2 запити на секунду; один batch на секунду залишає добрий запас. */
const BATCH_PAUSE_MS = 1000;
const REQUEST_TIMEOUT_MS = 15_000;

interface OutgoingEmail extends RenderedEmail {
  to: string;
  headers?: Record<string, string>;
}

interface PostResult {
  ok: boolean;
  status: number;
}

/**
 * Надсилає листи платформи через Resend. Без `RESEND_API_KEY` і `MAIL_FROM` він неактивний:
 * кожен виклик тихо повертається. Надсилання ніколи не кидає помилку, невдалий лист не повинен
 * ламати дію, яка його спричинила (реєстрацію, розсилку новин).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly apiKey: string | undefined;
  private readonly from: string | undefined;
  private readonly replyTo: string | undefined;
  private readonly secret: string;
  private readonly webUrl: string;
  private readonly apiUrl: string;

  constructor(
    private readonly repository: MailRepository,
    config: ConfigService<Env, true>,
  ) {
    this.apiKey = config.get('RESEND_API_KEY', { infer: true });
    this.from = config.get('MAIL_FROM', { infer: true });
    this.replyTo = config.get('MAIL_REPLY_TO', { infer: true });
    this.secret = config.get('JWT_ACCESS_SECRET', { infer: true });
    const explicit = config.get('WEB_URL', { infer: true });
    this.webUrl = (explicit ?? config.get('CORS_ORIGINS', { infer: true })[0] ?? '').replace(
      /\/$/,
      '',
    );
    this.apiUrl = config.get('API_PUBLIC_URL', { infer: true }).replace(/\/$/, '');

    if (!this.enabled) {
      this.logger.log('Email is off: set RESEND_API_KEY and MAIL_FROM to send emails');
    }
  }

  get enabled(): boolean {
    return Boolean(this.apiKey && this.from);
  }

  /** Вітальний лист після реєстрації. Fire and forget: той, хто викликає, його не чекає. */
  sendWelcome(user: { email: string; name: string }): void {
    if (!this.enabled) return;
    const email = welcomeEmail({
      name: user.name,
      email: user.email,
      cabinetUrl: `${this.webUrl}/cabinet`,
      bannerUrl: `${this.webUrl}/email/welcome-banner.png`,
      privacyUrl: `${this.webUrl}/privacy`,
      supportEmail: this.replyTo ?? null,
    });
    void this.post('/emails', this.toPayload({ to: user.email, ...email })).then((result) => {
      if (!result.ok) this.logger.warn(`Welcome email to a new user failed (${result.status})`);
    });
  }

  /** Новини від адміна всім, хто не відписався. Працює у фоні, batch-ами. */
  sendNews(news: { title: string; body: string; link: string | null }): void {
    if (!this.enabled) return;
    void this.deliverNews(news).catch((error: Error) => {
      this.logger.warn(`News emails failed: ${error.message}`);
    });
  }

  /** Посилання у футері відписки в листі з новинами. */
  unsubscribeUrl(userId: string): string {
    const token = createUnsubscribeToken(this.secret, userId);
    return `${this.apiUrl}/${API_PREFIX}/mail/unsubscribe?u=${userId}&t=${token}`;
  }

  isValidUnsubscribe(userId: string, token: string): boolean {
    return isValidUnsubscribeToken(this.secret, userId, token);
  }

  get siteUrl(): string {
    return this.webUrl;
  }

  private async deliverNews(news: {
    title: string;
    body: string;
    link: string | null;
  }): Promise<void> {
    const recipients = await this.repository.listNewsRecipients();
    const url = news.link ? `${this.webUrl}${news.link}` : null;
    let sent = 0;

    for (let start = 0; start < recipients.length; start += BATCH_SIZE) {
      const batch = recipients.slice(start, start + BATCH_SIZE).map((recipient) => {
        const unsubscribeUrl = this.unsubscribeUrl(recipient.id);
        return this.toPayload({
          to: recipient.email,
          ...newsEmail({ title: news.title, body: news.body, url, unsubscribeUrl }),
          // Відписка в один клік (RFC 8058): поштові клієнти показують власну кнопку "Unsubscribe".
          headers: {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        });
      });

      const result = await this.post('/emails/batch', batch);
      if (!result.ok) {
        // Найчастіше це денна квота тарифу: наступні batch-і впадуть так само.
        this.logger.warn(
          `News emails stopped after ${sent} of ${recipients.length} (Resend answered ${result.status})`,
        );
        return;
      }
      sent += batch.length;
      if (start + BATCH_SIZE < recipients.length) await sleep(BATCH_PAUSE_MS);
    }

    this.logger.log(`News emails sent: ${sent}`);
  }

  private toPayload(email: OutgoingEmail): Record<string, unknown> {
    return {
      from: this.from,
      to: [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(this.replyTo ? { reply_to: this.replyTo } : {}),
      ...(email.headers ? { headers: email.headers } : {}),
    };
  }

  private async post(path: string, body: unknown): Promise<PostResult> {
    try {
      const response = await fetch(`${RESEND_URL}${path}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'User-Agent': 'formula-api',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        this.logger.warn(`Resend ${path} answered ${response.status}: ${detail.slice(0, 300)}`);
      }
      return { ok: response.ok, status: response.status };
    } catch (error) {
      this.logger.warn(`Resend ${path} failed: ${(error as Error).message}`);
      return { ok: false, status: 0 };
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
