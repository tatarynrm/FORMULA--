import type { ChatSenderRole, MessengerBot } from '../constants/index.js';
import type { ChatConversation, ChatMessage } from './chat.js';
import type { NotificationItem } from './notifications.js';

/**
 * Події, які api шле в потік `GET /events` (Server-Sent Events, JSON у `data`).
 * Клієнт реагує на потрібні йому, решту ігнорує.
 */
export type RealtimeEvent =
  /** Нове сповіщення для цього користувача разом із кількістю непрочитаних після нього. */
  | { type: 'notification'; notification: NotificationItem; unread: number }
  /** Сповіщення прочитано (тут або в іншій вкладці); `unread` це нова загальна кількість. */
  | { type: 'notifications.read'; unread: number }
  /** Щось змінилося, і клієнту варто перезавантажити дані (розсилка, лічильник черги). */
  | { type: 'notifications.refresh' }
  /** Нове повідомлення в чаті розмови, де бере участь користувач (або може її обробляти, для підтримки). */
  | { type: 'chat.message'; message: ChatMessage; conversation: ChatConversation }
  /** Друга сторона прочитала повідомлення розмови. */
  | { type: 'chat.read'; conversationId: string; readerRole: ChatSenderRole; readAt: string }
  /** Друга сторона зараз друкує (показується протягом `CHAT.TYPING_TTL_MS`). */
  | { type: 'chat.typing'; conversationId: string; role: ChatSenderRole; name: string }
  /** Розмова змінилася (наприклад, статус). */
  | { type: 'chat.conversation'; conversation: ChatConversation }
  /** Змінилося підключення бота-месенджера (прив'язано, надіслано телефон, вимкнено, відв'язано). */
  | { type: 'messenger.updated'; provider: MessengerBot };

export type RealtimeEventType = RealtimeEvent['type'];
