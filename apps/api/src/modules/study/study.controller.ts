import {
  AUTH_COOKIES,
  type DictionaryEntry,
  type FolderPreset,
  type SavedOverview,
  type SavedQuestionDetail,
} from '@formula/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AdminSection } from '../access/access.decorators.js';
import type { RequestUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  CreateDictionaryEntryDto,
  CreatePresetDto,
  RenameFolderDto,
  SaveItemDto,
  SaveTopicDto,
  toFolderChoice,
} from './dto/study.dto.js';
import { StudyService } from './study.service.js';

const UUID = new ParseUUIDPipe();

/** "Збережені": whole tests, single questions, base topics, and the folders they sit in. */
@ApiTags('saved')
@ApiCookieAuth(AUTH_COOKIES.ACCESS)
@UseGuards(JwtAuthGuard)
@Controller('saved')
export class SavedController {
  constructor(private readonly study: StudyService) {}

  @Get()
  @ApiOperation({ summary: 'Folders, offered folder names and everything saved' })
  overview(@CurrentUser() user: RequestUser): Promise<SavedOverview> {
    return this.study.overview(user.userId);
  }

  @Put('tests/:testId')
  @ApiOperation({ summary: 'Save a whole test (or move it to another folder)' })
  async saveTest(
    @CurrentUser() user: RequestUser,
    @Param('testId', UUID) testId: string,
    @Body() dto: SaveItemDto,
  ): Promise<{ saved: true }> {
    await this.study.saveTest(user.userId, testId, toFolderChoice(dto.folder));
    return { saved: true };
  }

  @Get('questions/:questionId')
  @ApiOperation({ summary: 'One question; the right answer only after the test was finished' })
  question(
    @CurrentUser() user: RequestUser,
    @Param('questionId', UUID) questionId: string,
  ): Promise<SavedQuestionDetail> {
    return this.study.question(user.userId, questionId);
  }

  @Put('questions/:questionId')
  async saveQuestion(
    @CurrentUser() user: RequestUser,
    @Param('questionId', UUID) questionId: string,
    @Body() dto: SaveItemDto,
  ): Promise<{ saved: true }> {
    await this.study.saveQuestion(user.userId, questionId, toFolderChoice(dto.folder));
    return { saved: true };
  }

  @Delete('questions/:questionId')
  @HttpCode(200)
  async removeQuestion(
    @CurrentUser() user: RequestUser,
    @Param('questionId', UUID) questionId: string,
  ): Promise<{ saved: false }> {
    await this.study.removeQuestion(user.userId, questionId);
    return { saved: false };
  }

  @Put('topics')
  async saveTopic(
    @CurrentUser() user: RequestUser,
    @Body() dto: SaveTopicDto,
  ): Promise<{ saved: true }> {
    await this.study.saveTopic(user.userId, dto.subject, dto.topic, toFolderChoice(dto.folder));
    return { saved: true };
  }

  @Delete('topics/:id')
  @HttpCode(200)
  async removeTopic(
    @CurrentUser() user: RequestUser,
    @Param('id', UUID) id: string,
  ): Promise<{ saved: false }> {
    await this.study.removeTopic(user.userId, id);
    return { saved: false };
  }

  @Patch('folders/:id')
  async renameFolder(
    @CurrentUser() user: RequestUser,
    @Param('id', UUID) id: string,
    @Body() dto: RenameFolderDto,
  ): Promise<{ renamed: true }> {
    await this.study.renameFolder(user.userId, id, dto.name);
    return { renamed: true };
  }

  @Delete('folders/:id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Delete a folder; what was inside stays saved without a folder' })
  async deleteFolder(
    @CurrentUser() user: RequestUser,
    @Param('id', UUID) id: string,
  ): Promise<{ deleted: true }> {
    await this.study.deleteFolder(user.userId, id);
    return { deleted: true };
  }
}

/** The test forms of any section need these lists, so reading them needs only a session. */
@ApiTags('catalogs')
@ApiCookieAuth(AUTH_COOKIES.ACCESS)
@UseGuards(JwtAuthGuard)
@Controller('test-dictionary')
export class DictionaryController {
  constructor(private readonly study: StudyService) {}

  @Get()
  list(): Promise<DictionaryEntry[]> {
    return this.study.listDictionary();
  }
}

/** "Довідники": categories, years, specialties, base subjects and offered folder names. */
@ApiTags('admin')
@AdminSection('catalogs')
@Controller('admin/catalogs')
export class CatalogsAdminController {
  constructor(private readonly study: StudyService) {}

  @Post('dictionary')
  @HttpCode(200)
  createEntry(@Body() dto: CreateDictionaryEntryDto): Promise<DictionaryEntry[]> {
    return this.study.createDictionaryEntry(dto.kind, dto.value);
  }

  @Delete('dictionary/:id')
  @HttpCode(200)
  deleteEntry(@Param('id', UUID) id: string): Promise<DictionaryEntry[]> {
    return this.study.deleteDictionaryEntry(id);
  }

  @Get('folders')
  listPresets(): Promise<FolderPreset[]> {
    return this.study.listPresets();
  }

  @Post('folders')
  @HttpCode(200)
  createPreset(@Body() dto: CreatePresetDto): Promise<FolderPreset[]> {
    return this.study.createPreset(dto.group, dto.name);
  }

  @Delete('folders/:id')
  @HttpCode(200)
  deletePreset(@Param('id', UUID) id: string): Promise<FolderPreset[]> {
    return this.study.deletePreset(id);
  }
}
