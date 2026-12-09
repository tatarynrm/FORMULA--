import type {
  TelegramCourse,
  TelegramLead,
  TelegramLeadPage,
  TelegramLeadStatus,
} from '@formula/shared';
import { Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service.js';

interface CourseRow {
  id: string;
  title: string;
  summary: string;
  audience: string;
  program: string;
  format: string;
  teacher: string;
  start_info: string;
  duration: string;
  platform_url: string | null;
  chat_url: string | null;
  is_published: boolean;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

interface LeadRow {
  id: string;
  telegram_user_id: string;
  telegram_name: string;
  telegram_username: string | null;
  course_id: string | null;
  course_title: string | null;
  message: string;
  status: TelegramLeadStatus | 'draft';
  internal_note: string;
  created_at: Date;
  updated_at: Date;
  answered_at: Date | null;
  chat_id?: string;
}

const COURSE_SELECT = `SELECT id, title, summary, audience, program, format, teacher, start_info,
  duration, platform_url, chat_url, is_published, sort_order, created_at, updated_at
  FROM telegram_courses`;

function mapCourse(row: CourseRow): TelegramCourse {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    audience: row.audience,
    program: row.program,
    format: row.format,
    teacher: row.teacher,
    startInfo: row.start_info,
    duration: row.duration,
    platformUrl: row.platform_url,
    chatUrl: row.chat_url,
    isPublished: row.is_published,
    sortOrder: row.sort_order,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function mapLead(row: LeadRow): TelegramLead {
  return {
    id: row.id,
    telegramUserId: row.telegram_user_id,
    telegramName: row.telegram_name,
    telegramUsername: row.telegram_username,
    courseId: row.course_id,
    courseTitle: row.course_title,
    message: row.message,
    status: row.status === 'draft' ? 'new' : row.status,
    internalNote: row.internal_note,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    answeredAt: row.answered_at?.toISOString() ?? null,
  };
}

@Injectable()
export class TelegramBusinessRepository {
  constructor(private readonly database: DatabaseService) {}

  async listCourses(publishedOnly: boolean): Promise<TelegramCourse[]> {
    const rows = await this.database.query<CourseRow>(
      `${COURSE_SELECT} WHERE ($1::boolean = false OR is_published) ORDER BY sort_order, created_at DESC`,
      [publishedOnly],
    );
    return rows.map(mapCourse);
  }

  async findCourse(id: string, publishedOnly = false): Promise<TelegramCourse | null> {
    const row = await this.database.queryOne<CourseRow>(
      `${COURSE_SELECT} WHERE id = $1 AND ($2::boolean = false OR is_published)`,
      [id, publishedOnly],
    );
    return row ? mapCourse(row) : null;
  }

  async saveCourse(
    id: string | null,
    data: Omit<TelegramCourse, 'id' | 'createdAt' | 'updatedAt'>,
    actorId: string,
  ): Promise<TelegramCourse | null> {
    const row = await this.database.queryOne<CourseRow>(
      id
        ? `UPDATE telegram_courses SET title=$2, summary=$3, audience=$4, program=$5, format=$6,
             teacher=$7, start_info=$8, duration=$9, platform_url=$10, chat_url=$11,
             is_published=$12, sort_order=$13, updated_by=$14 WHERE id=$1 RETURNING *`
        : `INSERT INTO telegram_courses (title, summary, audience, program, format, teacher,
             start_info, duration, platform_url, chat_url, is_published, sort_order, created_by, updated_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) RETURNING *`,
      id
        ? [
            id,
            data.title,
            data.summary,
            data.audience,
            data.program,
            data.format,
            data.teacher,
            data.startInfo,
            data.duration,
            data.platformUrl,
            data.chatUrl,
            data.isPublished,
            data.sortOrder,
            actorId,
          ]
        : [
            data.title,
            data.summary,
            data.audience,
            data.program,
            data.format,
            data.teacher,
            data.startInfo,
            data.duration,
            data.platformUrl,
            data.chatUrl,
            data.isPublished,
            data.sortOrder,
            actorId,
          ],
    );
    if (!row) return null;
    return mapCourse(row);
  }

  async deleteCourse(id: string): Promise<boolean> {
    const rows = await this.database.query(
      'DELETE FROM telegram_courses WHERE id=$1 RETURNING id',
      [id],
    );
    return rows.length > 0;
  }

  async beginLead(input: {
    telegramUserId: string;
    chatId: string;
    telegramName: string;
    telegramUsername: string | null;
    courseId: string | null;
  }): Promise<void> {
    await this.database.query(
      `INSERT INTO telegram_leads (telegram_user_id, chat_id, telegram_name, telegram_username, course_id)
       VALUES ($1,$2,$3,$4,$5)`,
      [
        input.telegramUserId,
        input.chatId,
        input.telegramName,
        input.telegramUsername,
        input.courseId,
      ],
    );
  }

  async submitDraft(telegramUserId: string, message: string): Promise<boolean> {
    const row = await this.database.queryOne<{ id: string }>(
      `UPDATE telegram_leads SET message=$2, status='new'
       WHERE id=(SELECT id FROM telegram_leads WHERE telegram_user_id=$1 AND status='draft'
         ORDER BY created_at DESC LIMIT 1)
       RETURNING id`,
      [telegramUserId, message],
    );
    return row !== null;
  }

  async listLeads(): Promise<TelegramLeadPage> {
    const rows = await this.database.query<LeadRow & { total: string }>(
      `SELECT l.id, l.telegram_user_id, l.telegram_name, l.telegram_username, l.course_id,
        c.title AS course_title, l.message, l.status, l.internal_note, l.created_at, l.updated_at,
        l.answered_at, count(*) OVER() AS total
       FROM telegram_leads l LEFT JOIN telegram_courses c ON c.id=l.course_id
       WHERE l.status <> 'draft' ORDER BY l.updated_at DESC LIMIT 200`,
    );
    return { items: rows.map(mapLead), total: Number(rows[0]?.total ?? 0) };
  }

  async findLeadRecipient(id: string): Promise<{ chatId: string } | null> {
    const row = await this.database.queryOne<{ chat_id: string }>(
      `SELECT chat_id FROM telegram_leads WHERE id=$1 AND status <> 'draft'`,
      [id],
    );
    return row ? { chatId: row.chat_id } : null;
  }

  async updateLead(
    id: string,
    status: TelegramLeadStatus,
    internalNote: string,
  ): Promise<(TelegramLead & { chatId: string }) | null> {
    const row = await this.database.queryOne<LeadRow>(
      `UPDATE telegram_leads SET status=$2, internal_note=$3,
         answered_at=CASE WHEN $2='answered' THEN COALESCE(answered_at, now()) ELSE answered_at END
       WHERE id=$1 AND status <> 'draft'
       RETURNING id, telegram_user_id, chat_id, telegram_name, telegram_username, course_id,
         (SELECT title FROM telegram_courses WHERE id=course_id) AS course_title,
         message, status, internal_note, created_at, updated_at, answered_at`,
      [id, status, internalNote],
    );
    return row ? { ...mapLead(row), chatId: row.chat_id ?? '' } : null;
  }
}
