import type {
  SaveTelegramCourseInput,
  TelegramCourse,
  TelegramLeadPage,
  TelegramLeadStatus,
} from '@formula/shared';
import { Injectable, NotFoundException } from '@nestjs/common';

import { TelegramApi } from './telegram.api.js';
import { TelegramBusinessRepository } from './telegram-business.repository.js';

@Injectable()
export class TelegramBusinessService {
  constructor(
    private readonly repository: TelegramBusinessRepository,
    private readonly telegram: TelegramApi,
  ) {}

  listPublicCourses(): Promise<TelegramCourse[]> {
    return this.repository.listCourses(true);
  }

  async getPublicCourse(id: string): Promise<TelegramCourse> {
    const course = await this.repository.findCourse(id, true);
    if (!course) throw new NotFoundException('Course not found');
    return course;
  }

  listCourses(): Promise<TelegramCourse[]> {
    return this.repository.listCourses(false);
  }

  async saveCourse(
    id: string | null,
    input: SaveTelegramCourseInput,
    actorId: string,
  ): Promise<TelegramCourse> {
    const course = await this.repository.saveCourse(id, input, actorId);
    if (!course) throw new NotFoundException('Course not found');
    return course;
  }

  async deleteCourse(id: string): Promise<void> {
    if (!(await this.repository.deleteCourse(id))) throw new NotFoundException('Course not found');
  }

  async beginLead(input: {
    telegramUserId: string;
    chatId: string;
    telegramName: string;
    telegramUsername: string | null;
    courseId: string | null;
  }): Promise<void> {
    if (input.courseId) await this.getPublicCourse(input.courseId);
    await this.repository.beginLead(input);
  }

  submitDraft(telegramUserId: string, message: string): Promise<boolean> {
    return this.repository.submitDraft(telegramUserId, message.slice(0, 3000));
  }

  listLeads(): Promise<TelegramLeadPage> {
    return this.repository.listLeads();
  }

  async updateLead(
    id: string,
    status: TelegramLeadStatus,
    internalNote: string,
    reply: string | undefined,
  ): Promise<void> {
    const nextStatus = reply?.trim() ? 'answered' : status;
    if (reply?.trim()) {
      const lead = await this.repository.findLeadRecipient(id);
      if (!lead) throw new NotFoundException('Telegram request not found');
      await this.telegram.sendMessage(lead.chatId, reply.trim().slice(0, 3000));
    }
    const updated = await this.repository.updateLead(id, nextStatus, internalNote);
    if (!updated) throw new NotFoundException('Telegram request not found');
  }

  static courseDescription(course: TelegramCourse): string {
    return [
      course.title,
      course.summary && `\n${course.summary}`,
      course.audience && `\nДля кого: ${course.audience}`,
      course.program && `\nПрограма: ${course.program}`,
      course.format && `\nФормат: ${course.format}`,
      course.teacher && `\nВикладач: ${course.teacher}`,
      course.startInfo && `\nСтарт: ${course.startInfo}`,
      course.duration && `\nТривалість: ${course.duration}`,
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 3900);
  }
}
