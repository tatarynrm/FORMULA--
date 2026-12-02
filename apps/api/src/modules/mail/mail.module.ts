import { Global, Module } from '@nestjs/common';

import { MailController } from './mail.controller.js';
import { MailRepository } from './mail.repository.js';
import { MailService } from './mail.service.js';

/**
 * Глобальний: auth (вітальний лист) і notifications (новини) надсилають пошту без імпорту модуля.
 * Без `RESEND_API_KEY` і `MAIL_FROM` він неактивний.
 */
@Global()
@Module({
  controllers: [MailController],
  providers: [MailRepository, MailService],
  exports: [MailService],
})
export class MailModule {}
