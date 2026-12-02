import type { ChatSenderRole, ChatStatus } from '../constants/index.js';

/** Студентська сторона розмови з підтримкою (сторона підтримки це «команда», а не одна людина). */
export interface ChatParticipant {
  id: string;
  name: string;
  surname: string;
  email: string;
  avatarFileId: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  /** `null`, коли акаунт видалено. */
  senderId: string | null;
  senderRole: ChatSenderRole;
  /** Display name of the sender at the time of sending ("Підтримка" for the team by default). */
  senderName: string;
  body: string;
  /** Картинка, завантажена з purpose `chat`, показується прямо в повідомленні. */
  imageFileId: string | null;
  createdAt: string;
  /** Коли інша сторона прочитала (`null` = ще ні). */
  readAt: string | null;
}

export interface ChatLastMessage {
  body: string;
  hasImage: boolean;
  senderRole: ChatSenderRole;
  createdAt: string;
}

/** Одна гілка студент ↔ підтримка. `unreadCount` для того, хто питає (студент чи підтримка). */
export interface ChatConversation {
  id: string;
  status: ChatStatus;
  student: ChatParticipant;
  lastMessage: ChatLastMessage | null;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
}

/** Гілка з останніми повідомленнями, від старих до нових; `hasMore` каже, що старіші є. */
export interface ChatThread {
  conversation: ChatConversation;
  messages: ChatMessage[];
  hasMore: boolean;
}

/** Старша сторінка повідомлень (від старих до нових); вантажиться через `?before=<id найстарішого повідомлення на екрані>`. */
export interface ChatMessagesPage {
  messages: ChatMessage[];
  hasMore: boolean;
}

export interface SendChatMessageInput {
  body?: string;
  imageFileId?: string | null;
}

export interface ChatConversationListQuery {
  status?: ChatStatus;
  /** Збігається з ім'ям, прізвищем або email студента. */
  q?: string;
  page?: number;
  limit?: number;
}
