import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module.js';
import { FilesModule } from '../files/files.module.js';
import { ChatController, ChatSupportController } from './chat.controller.js';
import { ChatRepository } from './chat.repository.js';
import { ChatService } from './chat.service.js';

// Сповіщення й realtime це глобальні модулі, тому імпортувати їх тут не треба.
@Module({
  imports: [AccessModule, FilesModule],
  controllers: [ChatController, ChatSupportController],
  providers: [ChatRepository, ChatService],
})
export class ChatModule {}
