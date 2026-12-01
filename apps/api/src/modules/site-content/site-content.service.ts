import {
  type AdminSiteContent,
  ERROR_CODES,
  SITE_SECTION_KEYS,
  type SiteContentOverrides,
  type SiteSection,
  type SiteSectionKey,
  findSiteSection,
  validateSiteSection,
} from '@formula/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { SiteContentRepository } from './site-content.repository.js';

const isSectionKey = (key: string): key is SiteSectionKey =>
  (SITE_SECTION_KEYS as readonly string[]).includes(key);

@Injectable()
export class SiteContentService {
  constructor(private readonly repository: SiteContentRepository) {}

  /** The changed sections, for the public site. No names or dates: anyone may read this. */
  async listPublic(): Promise<SiteContentOverrides> {
    const result: SiteContentOverrides = {};
    for (const record of await this.repository.findAll()) {
      if (isSectionKey(record.section)) result[record.section] = record.data;
    }
    return result;
  }

  async listForAdmin(): Promise<AdminSiteContent> {
    const result: AdminSiteContent = {};
    for (const record of await this.repository.findAll()) {
      if (!isSectionKey(record.section)) continue;
      result[record.section] = {
        data: record.data,
        updatedAt: record.updatedAt.toISOString(),
        updatedByName: record.updatedByName,
      };
    }
    return result;
  }

  async save(userId: string, key: string, data: unknown): Promise<AdminSiteContent> {
    const section = this.requireSection(key);
    const checked = validateSiteSection(section, data);
    if (!checked.ok) {
      throw new BadRequestException({
        code: ERROR_CODES.VALIDATION_FAILED,
        message: 'Validation failed',
        details: checked.errors.map(({ path, message }) => ({ field: path, message })),
      });
    }
    await this.repository.save(section.key, checked.value, userId);
    return this.listForAdmin();
  }

  /** Back to the default text. Not an error when the section was never changed. */
  async reset(key: string): Promise<AdminSiteContent> {
    await this.repository.remove(this.requireSection(key).key);
    return this.listForAdmin();
  }

  private requireSection(key: string): SiteSection {
    const section = findSiteSection(key);
    if (!section) throw new NotFoundException('Unknown site section');
    return section;
  }
}
