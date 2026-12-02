import { API_PREFIX } from '@formula/shared';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

import type { Env } from '../../config/env.js';
import {
  type RenderedEmail,
  newsEmail,
  passwordChangedEmail,
  passwordResetEmail,
  welcomeEmail,
} from './mail-templates.js';
import { MailRepository } from './mail.repository.js';
import { createUnsubscribeToken, isValidUnsubscribeToken } from './unsubscribe-token.js';

interface OutgoingEmail extends RenderedEmail {
  to: string;
  headers?: Record<string, string>;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string | undefined;
  private readonly authTransporter: Transporter | null;
  private readonly authFrom: string | undefined;
  private readonly replyTo: string | undefined;
  private readonly newsTransporter: Transporter | null;
  private readonly newsFrom: string | undefined;
  private readonly secret: string;
  private readonly webUrl: string;
  private readonly apiUrl: string;

  constructor(
    private readonly repository: MailRepository,
    config: ConfigService<Env, true>,
  ) {
    this.from = config.get('MAIL_FROM', { infer: true });
    this.authFrom = config.get('AUTH_MAIL_FROM', { infer: true });
    this.replyTo = config.get('MAIL_REPLY_TO', { infer: true });
    this.newsFrom = config.get('NEWS_MAIL_FROM', { infer: true });
    this.secret = config.get('JWT_ACCESS_SECRET', { infer: true });
    const explicit = config.get('WEB_URL', { infer: true });
    this.webUrl = (explicit ?? config.get('CORS_ORIGINS', { infer: true })[0] ?? '').replace(
      /\/$/,
      '',
    );
    this.apiUrl = config.get('API_PUBLIC_URL', { infer: true }).replace(/\/$/, '');
    const host = config.get('SMTP_HOST', { infer: true });
    const user = config.get('SMTP_USER', { infer: true });
    const pass = config.get('SMTP_PASS', { infer: true });
    this.transporter =
      host && user && pass
        ? nodemailer.createTransport({
            host,
            port: config.get('SMTP_PORT', { infer: true }),
            secure: config.get('SMTP_SECURE', { infer: true }),
            auth: { user, pass },
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 20_000,
          })
        : null;
    const authHost = config.get('AUTH_SMTP_HOST', { infer: true });
    const authUser = config.get('AUTH_SMTP_USER', { infer: true });
    const authPass = config.get('AUTH_SMTP_PASS', { infer: true });
    this.authTransporter =
      authHost && authUser && authPass
        ? nodemailer.createTransport({
            host: authHost,
            port: config.get('AUTH_SMTP_PORT', { infer: true }),
            secure: config.get('AUTH_SMTP_SECURE', { infer: true }),
            auth: { user: authUser, pass: authPass },
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 20_000,
          })
        : null;
    const newsHost = config.get('NEWS_SMTP_HOST', { infer: true });
    const newsUser = config.get('NEWS_SMTP_USER', { infer: true });
    const newsPass = config.get('NEWS_SMTP_PASS', { infer: true });
    this.newsTransporter =
      newsHost && newsUser && newsPass
        ? nodemailer.createTransport({
            host: newsHost,
            port: config.get('NEWS_SMTP_PORT', { infer: true }),
            secure: config.get('NEWS_SMTP_SECURE', { infer: true }),
            auth: { user: newsUser, pass: newsPass },
            connectionTimeout: 10_000,
            greetingTimeout: 10_000,
            socketTimeout: 20_000,
          })
        : null;
    if (!this.enabled)
      this.logger.log('Email is off: configure SMTP_* or AUTH_SMTP_* and the matching sender');
  }

  get enabled(): boolean {
    return Boolean((this.authTransporter && this.authFrom) || (this.transporter && this.from));
  }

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
    void this.deliverAccount({ to: user.email, ...email }).catch((error: Error) => {
      this.logger.warn(`Welcome email delivery failed: ${error.message}`);
    });
  }

  sendPasswordChanged(user: { email: string; name: string }): void {
    if (!this.enabled) return;
    void this.deliverAccount({
      to: user.email,
      ...passwordChangedEmail(user.name, this.webUrl),
    }).catch((error: Error) => {
      this.logger.warn(`Password change email delivery failed: ${error.message}`);
    });
  }

  sendPasswordReset(user: { email: string; name: string }, token: string): void {
    if (!this.enabled) return;
    const resetUrl = `${this.webUrl}/reset-password?token=${encodeURIComponent(token)}`;
    void this.deliverAccount({
      to: user.email,
      ...passwordResetEmail(user.name, resetUrl),
    }).catch((error: Error) => {
      this.logger.warn(`Password reset email delivery failed: ${error.message}`);
    });
  }

  sendNews(news: { title: string; body: string; link: string | null }): void {
    if (!this.newsTransporter || !this.newsFrom) {
      this.logger.warn(
        'News email is disabled: configure NEWS_SMTP_* with a campaign email provider',
      );
      return;
    }
    void this.deliverNews(news).catch((error: Error) => {
      this.logger.warn(`News emails failed: ${error.message}`);
    });
  }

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
    for (const recipient of recipients) {
      const unsubscribeUrl = this.unsubscribeUrl(recipient.id);
      try {
        await this.deliverNewsMessage({
          to: recipient.email,
          ...newsEmail({ title: news.title, body: news.body, url, unsubscribeUrl }),
          headers: {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        });
        sent += 1;
      } catch (error) {
        this.logger.warn(`News email to a recipient failed: ${(error as Error).message}`);
      }
      if (sent < recipients.length) await sleep(250);
    }
    this.logger.log(`News emails sent: ${sent} of ${recipients.length}`);
  }

  private async deliver(email: OutgoingEmail): Promise<void> {
    if (!this.transporter || !this.from) throw new Error('Outgoing SMTP is not configured');
    await this.transporter.sendMail({
      from: this.from,
      to: email.to,
      replyTo: this.replyTo,
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: email.headers,
    });
  }

  private async deliverAccount(email: OutgoingEmail): Promise<void> {
    if (this.authTransporter && this.authFrom) {
      await this.authTransporter.sendMail({
        from: this.authFrom,
        to: email.to,
        replyTo: this.replyTo,
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: email.headers,
      });
      return;
    }
    await this.deliver(email);
  }

  private async deliverNewsMessage(email: OutgoingEmail): Promise<void> {
    if (!this.newsTransporter || !this.newsFrom) throw new Error('Campaign SMTP is not configured');
    await this.newsTransporter.sendMail({
      from: this.newsFrom,
      to: email.to,
      replyTo: this.replyTo,
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: email.headers,
    });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
