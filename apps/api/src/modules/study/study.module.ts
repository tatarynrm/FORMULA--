import { Module } from '@nestjs/common';

import { AccessModule } from '../access/access.module.js';
import { AttemptsModule } from '../attempts/attempts.module.js';
import { TestsModule } from '../tests/tests.module.js';
import {
  CatalogsAdminController,
  DictionaryController,
  SavedController,
} from './study.controller.js';
import { StudyRepository } from './study.repository.js';
import { StudyService } from './study.service.js';

@Module({
  imports: [AccessModule, AttemptsModule, TestsModule],
  controllers: [SavedController, DictionaryController, CatalogsAdminController],
  providers: [StudyRepository, StudyService],
})
export class StudyModule {}
