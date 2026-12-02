import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';

import { AdminSection } from '../access/access.decorators.js';
import { MailboxService } from './mailbox.service.js';

class ReplyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(20_000)
  text!: string;
}

@AdminSection('mail')
@Controller('admin/mail')
export class MailboxController {
  constructor(private readonly mailbox: MailboxService) {}
  @Get('status') status() {
    return this.mailbox.status();
  }
  @Get('messages') list() {
    return this.mailbox.list('INBOX');
  }
  @Get('sent') sent() {
    return this.mailbox.list('Sent');
  }
  @Get('sent/:uid') readSent(@Param('uid', ParseIntPipe) uid: number) {
    return this.mailbox.read(uid, 'Sent');
  }
  @Get('messages/:uid') read(@Param('uid', ParseIntPipe) uid: number) {
    return this.mailbox.read(uid, 'INBOX');
  }
  @Post('messages/:uid/reply') reply(
    @Param('uid', ParseIntPipe) uid: number,
    @Body() body: ReplyDto,
  ) {
    return this.mailbox.reply(uid, body.text);
  }
}
