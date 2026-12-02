import type {
  ChatConversation,
  ChatMessage,
  ChatSenderRole,
  ChatStatus,
  PaginationMeta,
} from '@formula/shared';

import type { ThreadEndpoints } from '../api/chat-api';

/** Оптимістичне повідомлення має стан `sending`, поки api не відповість; `failed` дає змогу повторити. */
export type SendState = 'sending' | 'failed';

/**
 * Повідомлення на екрані: або з api, або наше, яке ще в дорозі. Друге має `localId` (він же `id`,
 * поки його не замінить повідомлення з сервера) і `state`.
 */
export interface ThreadMessage extends ChatMessage {
  localId?: string;
  state?: SendState;
}

/** Системний рядок у стрічці: розмову закрили або відкрили знову. */
export interface StatusNotice {
  id: string;
  status: ChatStatus;
  /** Коли це сталося; за цим часом рядок сортується серед повідомлень. */
  at: string;
}

/** Що тримає запит треду: відповідь api плюс стан лише на клієнті (оптимістичні рядки, сповіщення). */
export interface ThreadData {
  conversation: ChatConversation;
  /** Спершу найстаріші. */
  messages: ThreadMessage[];
  /** Перед першим є старіші повідомлення. */
  hasMore: boolean;
  notices: StatusNotice[];
}

/**
 * З яким тредом працює компонент: власним тредом студента або адмінським переглядом розмови.
 * `side` каже, які повідомлення "наші" (показуються праворуч).
 */
export interface ThreadScope {
  side: ChatSenderRole;
  queryKey: readonly unknown[];
  endpoints: ThreadEndpoints;
}

/** Фільтри списку вхідних в адмінці (номер сторінки веде infinite query). */
export interface ConversationListFilter {
  status: ChatStatus;
  q: string;
}

export interface ConversationPage {
  items: ChatConversation[];
  meta: PaginationMeta;
}
