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
import { FilesService } from '../files/files.service.js';

function mediaReferences(
  section: SiteSection,
  data: unknown,
): { id: string; purpose: 'site-image' | 'site-video' }[] {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
  const record = data as Record<string, unknown>;
  const found: { id: string; purpose: 'site-image' | 'site-video' }[] = [];
  for (const field of section.fields) {
    const value = record[field.key];
    if (field.kind === 'media' && typeof value === 'string' && value) {
      found.push({ id: value, purpose: field.mediaType === 'image' ? 'site-image' : 'site-video' });
    } else if (field.kind === 'list' && Array.isArray(value)) {
      for (const item of value)
        found.push(...mediaReferences({ ...section, fields: field.fields }, item));
    }
  }
  return found;
}

const isSectionKey = (key: string): key is SiteSectionKey =>
  (SITE_SECTION_KEYS as readonly string[]).includes(key);

@Injectable()
export class SiteContentService {
  constructor(
    private readonly repository: SiteContentRepository,
    private readonly files: FilesService,
  ) {}

  /** Змінені секції для публічного сайту. Без імен і дат: це може читати будь-хто. */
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
    const nextMedia = mediaReferences(section, checked.value);
    await Promise.all(nextMedia.map(({ id, purpose }) => this.files.assertSiteMedia(id, purpose)));
    const previousData = await this.repository.findSection(section.key);
    await this.repository.save(section.key, checked.value, userId);
    const retained = new Set(nextMedia.map(({ id }) => id));
    const removed = new Set(mediaReferences(section, previousData).map(({ id }) => id));
    await Promise.all(
      [...removed].filter((id) => !retained.has(id)).map((id) => this.files.deleteIfUnused(id)),
    );
    return this.listForAdmin();
  }

  /** Повертає стандартний текст. Не помилка, якщо секцію ніколи не змінювали. */
  async reset(key: string): Promise<AdminSiteContent> {
    const section = this.requireSection(key);
    const previousData = await this.repository.findSection(section.key);
    await this.repository.remove(section.key);
    await Promise.all(
      [...new Set(mediaReferences(section, previousData).map(({ id }) => id))].map((id) =>
        this.files.deleteIfUnused(id),
      ),
    );
    return this.listForAdmin();
  }

  private requireSection(key: string): SiteSection {
    const section = findSiteSection(key);
    if (!section) throw new NotFoundException('Unknown site section');
    return section;
  }
}
