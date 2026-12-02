import { Global, Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module.js';
import { RealtimeController } from './realtime.controller.js';
import { RealtimeService } from './realtime.service.js';

/** Глобальний: будь-який сервіс може надсилати live-події без імпорту модуля. */
@Global()
@Module({
  imports: [AccessModule],
  controllers: [RealtimeController],
  providers: [RealtimeService],
  exports: [RealtimeService],
})
export class RealtimeModule {}
