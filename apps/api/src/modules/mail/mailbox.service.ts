import { randomUUID } from 'node:crypto';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

import type { Env } from '../../config/env.js';

export interface MailboxMessage {
  uid: number;
  from: string;
  fromName: string;
  subject: string;
  date: string;
  snippet: string;
  unread: boolean;
}

@Injectable()
export class MailboxService {
  private readonly logger = new Logger(MailboxService.name);
  private readonly address?: string;
  private readonly imap?: { host: string; port: number; user: string; pass: string };
  private readonly smtp?: Transporter;

  constructor(config: ConfigService<Env, true>) {
    this.address = config.get('MAILBOX_ADDRESS', { infer: true });
    const imapHost = config.get('MAILBOX_IMAP_HOST', { infer: true });
    const imapUser = config.get('MAILBOX_IMAP_USER', { infer: true });
    const imapPass = config.get('MAILBOX_IMAP_PASS', { infer: true });
    if (imapHost && imapUser && imapPass) {
      this.imap = {
        host: imapHost,
        port: config.get('MAILBOX_IMAP_PORT', { infer: true }),
        user: imapUser,
        pass: imapPass,
      };
    }
    const smtpHost = config.get('MAILBOX_SMTP_HOST', { infer: true });
    const smtpUser = config.get('MAILBOX_SMTP_USER', { infer: true });
    const smtpPass = config.get('MAILBOX_SMTP_PASS', { infer: true });
    if (smtpHost && smtpUser && smtpPass) {
      const port = config.get('MAILBOX_SMTP_PORT', { infer: true });
      this.smtp = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure: port === 465,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: 10_000,
        socketTimeout: 20_000,
      });
    }
  }

  get configured(): boolean {
    return Boolean(this.address && this.imap && this.smtp);
  }
  status() {
    return { configured: this.configured, address: this.address ?? null };
  }

  async list(folder: 'INBOX' | 'Sent' = 'INBOX'): Promise<MailboxMessage[]> {
    const client = this.client();
    try {
      await client.connect();
      const actualFolder = folder === 'Sent' ? await this.sentFolder(client) : 'INBOX';
      const lock = await client.getMailboxLock(actualFolder);
      try {
        const uids = (await client.search({ all: true }, { uid: true })) || [];
        const latest = uids.slice(-50).reverse();
        const result: MailboxMessage[] = [];
        if (latest.length) {
          for await (const item of client.fetch(
            latest.join(','),
            { uid: true, envelope: true, flags: true, internalDate: true },
            { uid: true },
          )) {
            const from = item.envelope?.from?.[0];
            result.push({
              uid: item.uid,
              from: from?.address ?? '',
              fromName: from?.name ?? from?.address ?? 'Невідомий відправник',
              subject: item.envelope?.subject ?? '(без теми)',
              date: new Date(item.internalDate ?? item.envelope?.date ?? Date.now()).toISOString(),
              snippet: '',
              unread: !item.flags?.has('\\Seen'),
            });
          }
        }
        return result;
      } finally {
        lock.release();
      }
    } finally {
      await client.logout().catch(() => undefined);
    }
  }

  async read(uid: number, folder: 'INBOX' | 'Sent' = 'INBOX') {
    const client = this.client();
    try {
      await client.connect();
      const actualFolder = folder === 'Sent' ? await this.sentFolder(client) : 'INBOX';
      const lock = await client.getMailboxLock(actualFolder);
      try {
        const item = await client.fetchOne(uid, { source: true }, { uid: true });
        if (!item || !item.source) return null;
        const parsed = await simpleParser(item.source);
        if (folder === 'INBOX') await client.messageFlagsAdd(uid, ['\\Seen'], { uid: true });
        const from = parsed.from
          ? (Array.isArray(parsed.from)
              ? parsed.from.flatMap((group) => group.value)
              : parsed.from.value
            )
              .map((address) =>
                address.name ? `${address.name} <${address.address}>` : address.address,
              )
              .join(', ')
          : '';
        const to = parsed.to
          ? (Array.isArray(parsed.to) ? parsed.to.flatMap((group) => group.value) : parsed.to.value)
              .map((address) =>
                address.name ? `${address.name} <${address.address}>` : address.address,
              )
              .join(', ')
          : '';
        return {
          uid,
          from,
          to,
          subject: parsed.subject ?? '(без теми)',
          date: new Date(parsed.date ?? Date.now()).toISOString(),
          text: parsed.text || 'Цей лист не містить текстової версії.',
          messageId: parsed.messageId ?? null,
          references: parsed.references ?? [],
        };
      } finally {
        lock.release();
      }
    } finally {
      await client.logout().catch(() => undefined);
    }
  }

  async reply(uid: number, text: string): Promise<{ sent: true }> {
    if (!this.smtp || !this.address)
      throw new ServiceUnavailableException('Поштова скринька не налаштована');
    const original = await this.read(uid, 'INBOX');
    if (!original?.from)
      throw new ServiceUnavailableException('Не вдалося прочитати лист для відповіді');
    const target = original.from.match(/<([^<>]+)>/)?.[1] ?? original.from;
    const inReplyTo = original.messageId ?? undefined;
    const options = {
      from: this.address,
      to: target,
      subject: /^re:/i.test(original.subject) ? original.subject : `Re: ${original.subject}`,
      text: text.trim(),
      messageId: `<${randomUUID()}@${this.address.split('@')[1] ?? 'palamarm.shop'}>`,
      inReplyTo,
      references: original.references.length
        ? [...original.references, ...(inReplyTo ? [inReplyTo] : [])].join(' ')
        : inReplyTo,
    };
    const raw = await nodemailer
      .createTransport({ streamTransport: true, buffer: true, newline: 'unix' })
      .sendMail(options);
    await this.smtp.sendMail(options);
    if (Buffer.isBuffer(raw.message)) {
      const client = this.client();
      try {
        await client.connect();
        const folder = await this.sentFolder(client);
        await client.append(folder, raw.message, ['\\Seen']);
      } catch (error) {
        this.logger.warn(
          `Reply was sent, but could not be saved to Sent: ${(error as Error).message}`,
        );
      } finally {
        await client.logout().catch(() => undefined);
      }
    }
    return { sent: true };
  }

  private client(): ImapFlow {
    if (!this.imap)
      throw new ServiceUnavailableException('IMAP для поштової скриньки не налаштований');
    return new ImapFlow({
      host: this.imap.host,
      port: this.imap.port,
      secure: true,
      auth: { user: this.imap.user, pass: this.imap.pass },
      logger: false,
    });
  }

  private async sentFolder(client: ImapFlow): Promise<string> {
    const folders = await client.list();
    return folders.find((folder) => folder.specialUse === '\\Sent')?.path ?? 'Sent';
  }
}
