import type { NotificationType } from '../constants/index.js';

/** Один запис дзвіночка. Зберігається в api, така сама структура піде в майбутні канали (Telegram, email). */
export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  /** Шлях на сайті, куди веде сповіщення, напр. `/cabinet/attempts/<id>/result`. */
  link: string | null;
  /** Деталі залежно від типу (id), для клієнта і для майбутніх каналів. */
  data: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

/** Числа для дзвіночка: непрочитані сповіщення, а для адмінів ще й черги, які вони можуть обробляти. */
export interface NotificationSummary {
  unread: number;
  /** Ситуаційні спроби, що чекають перевірки; `null`, якщо в користувача немає розділу `reviews`. */
  pendingReviews: number | null;
  /** Розмови підтримки з непрочитаними повідомленнями студентів; `null` без розділу `support`. */
  unreadChats: number | null;
  /**
   * Unread support chat MESSAGES for the badge next to «Підтримка» in the menu: a student's count
   * is the answers of the team they have not read; an admin with the `support` section gets the
   * unread messages of all students. `null` for an admin without that section.
   */
  chatUnread: number | null;
  /** Відгуки, що чекають модерації; `null`, якщо в адміна немає розділу `testimonials`. */
  pendingTestimonials: number | null;
}

/** Новина, яку адмін надіслав усім студентам (зберігається для сторінки історії). */
export interface NotificationBroadcast {
  id: string;
  title: string;
  body: string;
  link: string | null;
  /** Скільком студентам вона дійшла. */
  recipients: number;
  sentAt: string;
  sentBy: { id: string; name: string } | null;
}

export interface SendBroadcastInput {
  title: string;
  body: string;
  link?: string | null;
}
