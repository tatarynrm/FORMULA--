import { Global, Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module.js';
import { MailController } from './mail.controller.js';
import { MailboxController } from './mailbox.controller.js';
import { MailboxService } from './mailbox.service.js';
import { MailRepository } from './mail.repository.js';
import { MailService } from './mail.service.js';

/**
 * Глобальний: auth (вітальний лист) і notifications (новини) надсилають пошту без імпорту модуля.
 * Вихідні листи працюють через SMTP, а скринька підтримки — через IMAP/SMTP.
 */
@Global()
@Module({
  imports: [AccessModule],
  controllers: [MailController, MailboxController],
  providers: [MailRepository, MailService, MailboxService],
  exports: [MailService],
})
export class MailModule {}
