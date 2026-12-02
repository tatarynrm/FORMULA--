import type { AdminSiteContent, SiteContentOverrides } from '@formula/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { AdminSection } from '../access/access.decorators.js';
import type { RequestUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SaveSiteSectionDto } from './dto/site-content.dto.js';
import { SiteContentService } from './site-content.service.js';
import { FilesService } from '../files/files.service.js';
import { StorageService } from '../files/storage.service.js';

/** Публічна частина: що лендинг показує замість стандартних текстів. */
@ApiTags('site-content')
@Controller('site-content')
export class SiteContentController {
  constructor(
    private readonly content: SiteContentService,
    private readonly files: FilesService,
    private readonly storage: StorageService,
  ) {}

  @Get()
  // Вебзастосунок має власний короткий кеш; другий тут лише затримував би збережену зміну.
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Changed texts of the public site (no sign-in needed)' })
  list(): Promise<SiteContentOverrides> {
    return this.content.listPublic();
  }

  @Get('media/:id')
  @ApiOperation({ summary: 'Stream a media file currently used by the public site' })
  async media(
    @Param('id', ParseUUIDPipe) id: string,
    @Headers('range') rangeHeader: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.files.getPublicSiteMedia(id);
    // Public site and API are sibling subdomains; permit the browser to follow a CDN redirect.
    response.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    const signedUrl = await this.storage.signedUrl(file.storageKey, {
      contentType: file.mimeType,
      disposition: 'inline',
      expiresInSeconds: 3600,
    });
    if (signedUrl) {
      response.setHeader('Cache-Control', 'public, max-age=300');
      response.redirect(302, signedUrl);
      return;
    }
    const size = await this.storage.size(file.storageKey);
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader ?? '');
    let range: { start: number; end: number } | null = null;
    if (match) {
      const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2] || 0));
      const end = match[2] && match[1] ? Math.min(size - 1, Number(match[2])) : size - 1;
      if (!Number.isSafeInteger(start) || start < 0 || start >= size || end < start) {
        response.status(416).setHeader('Content-Range', `bytes */${size}`).end();
        return;
      }
      range = { start, end };
    }
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader('Content-Disposition', 'inline');
    response.setHeader('Cache-Control', 'public, max-age=3600, immutable');
    response.setHeader('Accept-Ranges', 'bytes');
    if (range) {
      response.status(206);
      response.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
      response.setHeader('Content-Length', String(range.end - range.start + 1));
    } else {
      response.setHeader('Content-Length', String(size));
    }
    const stream = this.storage.read(file.storageKey, range ?? undefined);
    stream.on('error', () => response.destroy());
    response.on('close', () => stream.destroy());
    stream.pipe(response);
  }
}

/** Редагування. Потрібна секція `site`: суперадміни або субадміни, яким її надали. */
@ApiTags('admin')
@AdminSection('site')
@Controller('admin/site-content')
export class SiteContentAdminController {
  constructor(private readonly content: SiteContentService) {}

  @Get()
  @ApiOperation({ summary: 'Changed sections with the author and the time of the change' })
  list(): Promise<AdminSiteContent> {
    return this.content.listForAdmin();
  }

  @Put(':section')
  @ApiOperation({ summary: 'Save all texts of one section' })
  save(
    @CurrentUser() user: RequestUser,
    @Param('section') section: string,
    @Body() dto: SaveSiteSectionDto,
  ): Promise<AdminSiteContent> {
    return this.content.save(user.userId, section, dto.data);
  }

  @Delete(':section')
  @HttpCode(200)
  @ApiOperation({ summary: 'Return one section to its default text' })
  reset(@Param('section') section: string): Promise<AdminSiteContent> {
    return this.content.reset(section);
  }
}
