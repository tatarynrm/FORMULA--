import {
  AUTH_COOKIES,
  type VideoPlayback,
  type VideoSettings,
  type VideoUploadSession,
} from '@formula/shared';
import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AdminSection } from '../access/access.decorators.js';
import type { RequestUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { StartVideoUploadDto } from './dto/videos.dto.js';
import { VideosService } from './videos.service.js';

const UUID = new ParseUUIDPipe();

/** Завантаження відеолекцій у Bunny Stream. Потрібен розділ subjects. */
@ApiTags('admin')
@AdminSection('subjects')
@Controller('admin')
export class VideosAdminController {
  constructor(private readonly videos: VideosService) {}

  @Get('video-settings')
  @ApiOperation({ summary: 'Whether videos go to Bunny Stream, and the limits of an upload' })
  settings(): VideoSettings {
    return this.videos.settings();
  }

  @Post('subtopics/:id/videos')
  @ApiOperation({
    summary:
      'Start a video upload: creates the video at Bunny Stream and its material, returns a signed ' +
      'ticket for sending the file straight to Bunny (TUS)',
  })
  startUpload(
    @CurrentUser() user: RequestUser,
    @Param('id', UUID) id: string,
    @Body() dto: StartVideoUploadDto,
  ): Promise<VideoUploadSession> {
    return this.videos.startUpload(user.userId, id, dto);
  }
}

/** Перегляд. Хто увійшов і має доступ до матеріалу, отримує посилання на плеєр. */
@ApiTags('videos')
@ApiCookieAuth(AUTH_COOKIES.ACCESS)
@UseGuards(JwtAuthGuard)
@Controller()
export class VideosController {
  constructor(private readonly videos: VideosService) {}

  @Get('materials/:id/playback')
  @ApiOperation({
    summary: 'The signed address of the player of a video material (404 without access)',
  })
  playback(
    @CurrentUser() user: RequestUser,
    @Param('id', UUID) id: string,
  ): Promise<VideoPlayback> {
    return this.videos.playback(user.userId, id);
  }
}
