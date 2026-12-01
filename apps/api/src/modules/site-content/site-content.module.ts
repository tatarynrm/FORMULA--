import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module.js';
import { SiteContentAdminController, SiteContentController } from './site-content.controller.js';
import { SiteContentRepository } from './site-content.repository.js';
import { SiteContentService } from './site-content.service.js';

@Module({
  imports: [AccessModule],
  controllers: [SiteContentController, SiteContentAdminController],
  providers: [SiteContentRepository, SiteContentService],
})
export class SiteContentModule {}
