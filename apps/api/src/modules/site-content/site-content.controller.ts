import type { AdminSiteContent, SiteContentOverrides } from '@formula/shared';
import { Body, Controller, Delete, Get, Header, HttpCode, Param, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { AdminSection } from '../access/access.decorators.js';
import type { RequestUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SaveSiteSectionDto } from './dto/site-content.dto.js';
import { SiteContentService } from './site-content.service.js';

/** Public side: what the landing page shows instead of its default texts. */
@ApiTags('site-content')
@Controller('site-content')
export class SiteContentController {
  constructor(private readonly content: SiteContentService) {}

  @Get()
  // The web app has its own short cache; a second one here would only delay a saved change.
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Changed texts of the public site (no sign-in needed)' })
  list(): Promise<SiteContentOverrides> {
    return this.content.listPublic();
  }
}

/** Editing. Needs the `site` section: superadmins, or subadmins who were granted it. */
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
