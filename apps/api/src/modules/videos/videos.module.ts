import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module.js';
import { BunnyStreamClient } from './bunny-stream.client.js';
import { VideosAdminController, VideosController } from './videos.controller.js';
import { VideosRepository } from './videos.repository.js';
import { VideosService } from './videos.service.js';

@Module({
  imports: [AccessModule],
  controllers: [VideosAdminController, VideosController],
  providers: [VideosRepository, VideosService, BunnyStreamClient],
  exports: [VideosService],
})
export class VideosModule {}
