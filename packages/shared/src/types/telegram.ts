export type TelegramLeadStatus = 'new' | 'in_progress' | 'answered' | 'closed';

/** Product information shown in the public Telegram bot; it does not create a platform account. */
export interface TelegramCourse {
  id: string;
  title: string;
  summary: string;
  audience: string;
  program: string;
  format: string;
  teacher: string;
  startInfo: string;
  duration: string;
  platformUrl: string | null;
  chatUrl: string | null;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface TelegramLead {
  id: string;
  telegramName: string;
  telegramUsername: string | null;
  telegramUserId: string;
  courseId: string | null;
  courseTitle: string | null;
  message: string;
  status: TelegramLeadStatus;
  internalNote: string;
  createdAt: string;
  updatedAt: string;
  answeredAt: string | null;
}

export interface TelegramLeadPage {
  items: TelegramLead[];
  total: number;
}

export interface SaveTelegramCourseInput {
  title: string;
  summary: string;
  audience: string;
  program: string;
  format: string;
  teacher: string;
  startInfo: string;
  duration: string;
  platformUrl: string | null;
  chatUrl: string | null;
  isPublished: boolean;
  sortOrder: number;
}

export interface UpdateTelegramLeadInput {
  status: TelegramLeadStatus;
  internalNote: string;
  reply?: string;
}
