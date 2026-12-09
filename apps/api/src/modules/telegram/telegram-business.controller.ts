import type { SaveTelegramCourseInput, TelegramCourse, TelegramLeadPage } from '@formula/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { AdminSection } from '../access/access.decorators.js';
import type { RequestUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SaveTelegramCourseDto, UpdateTelegramLeadDto } from './dto/telegram-business.dto.js';
import { TelegramBusinessService } from './telegram-business.service.js';

@ApiTags('telegram')
@Controller('telegram/courses')
export class TelegramPublicController {
  constructor(private readonly telegram: TelegramBusinessService) {}

  @Get()
  @ApiOperation({ summary: 'Published public course catalog for the Telegram bot' })
  courses(): Promise<TelegramCourse[]> {
    return this.telegram.listPublicCourses();
  }

  @Get(':id')
  course(@Param('id', ParseUUIDPipe) id: string): Promise<TelegramCourse> {
    return this.telegram.getPublicCourse(id);
  }
}

@ApiTags('admin')
@AdminSection('telegram-courses')
@Controller('admin/telegram/courses')
export class TelegramCoursesAdminController {
  constructor(private readonly telegram: TelegramBusinessService) {}

  @Get()
  list(): Promise<TelegramCourse[]> {
    return this.telegram.listCourses();
  }

  @Post()
  @HttpCode(200)
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: SaveTelegramCourseDto,
  ): Promise<TelegramCourse> {
    return this.telegram.saveCourse(null, dto as SaveTelegramCourseInput, user.userId);
  }

  @Put(':id')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveTelegramCourseDto,
  ): Promise<TelegramCourse> {
    return this.telegram.saveCourse(id, dto as SaveTelegramCourseInput, user.userId);
  }

  @Delete(':id')
  @HttpCode(200)
  async delete(@Param('id', ParseUUIDPipe) id: string): Promise<{ deleted: true }> {
    await this.telegram.deleteCourse(id);
    return { deleted: true };
  }
}

@ApiTags('admin')
@AdminSection('telegram-leads')
@Controller('admin/telegram/leads')
export class TelegramLeadsAdminController {
  constructor(private readonly telegram: TelegramBusinessService) {}

  @Get()
  list(): Promise<TelegramLeadPage> {
    return this.telegram.listLeads();
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a guest inquiry and optionally send a reply to Telegram' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTelegramLeadDto,
  ): Promise<{ updated: true }> {
    await this.telegram.updateLead(id, dto.status, dto.internalNote, dto.reply);
    return { updated: true };
  }
}
