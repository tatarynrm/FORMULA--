import { Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';

export interface SiteContentRecord {
  section: string;
  data: unknown;
  updatedAt: Date;
  updatedByName: string | null;
}

interface SiteContentRow {
  section: string;
  data: unknown;
  updated_at: Date;
  updated_by_name: string | null;
}

@Injectable()
export class SiteContentRepository {
  constructor(private readonly database: DatabaseService) {}

  async findAll(): Promise<SiteContentRecord[]> {
    const rows = await this.database.query<SiteContentRow>(
      `SELECT c.section, c.data, c.updated_at,
              NULLIF(trim(concat_ws(' ', u.name, u.surname)), '') AS updated_by_name
       FROM site_content c
       LEFT JOIN users u ON u.id = c.updated_by`,
    );
    return rows.map((row) => ({
      section: row.section,
      data: row.data,
      updatedAt: row.updated_at,
      updatedByName: row.updated_by_name,
    }));
  }

  async findSection(section: string): Promise<unknown | null> {
    const row = await this.database.queryOne<{ data: unknown }>(
      'SELECT data FROM site_content WHERE section = $1',
      [section],
    );
    return row?.data ?? null;
  }

  async save(section: string, data: Record<string, unknown>, userId: string): Promise<void> {
    await this.database.query(
      `INSERT INTO site_content (section, data, updated_by, updated_at)
       VALUES ($1, $2::jsonb, $3, now())
       ON CONFLICT (section)
       DO UPDATE SET data = EXCLUDED.data, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [section, JSON.stringify(data), userId],
    );
  }

  async remove(section: string): Promise<void> {
    await this.database.query('DELETE FROM site_content WHERE section = $1', [section]);
  }
}
