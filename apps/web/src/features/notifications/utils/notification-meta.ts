import type { NotificationType } from '@formula/shared';
import {
  CheckCircle2,
  ClipboardList,
  Info,
  KeyRound,
  type LucideIcon,
  Megaphone,
  MessageCircle,
  Star,
} from 'lucide-react';

export interface NotificationMeta {
  icon: LucideIcon;
  /** Класи бульбашки з іконкою (колір тексту на м'якому фоні), лише дизайн-токени. */
  accent: string;
}

/** Як виглядає кожен тип сповіщення. Новий тип: додай у `NOTIFICATION_TYPES` у shared, потім сюди. */
const NOTIFICATION_META: Record<NotificationType, NotificationMeta> = {
  review_pending: { icon: ClipboardList, accent: 'bg-accent text-accent-blue' },
  review_done: { icon: CheckCircle2, accent: 'bg-success-soft text-success' },
  access_granted: { icon: KeyRound, accent: 'bg-secondary text-primary' },
  news: { icon: Megaphone, accent: 'bg-secondary text-primary' },
  chat_message: { icon: MessageCircle, accent: 'bg-accent text-accent-blue' },
  testimonial_pending: { icon: Star, accent: 'bg-secondary text-primary' },
  testimonial_result: { icon: Star, accent: 'bg-success-soft text-success' },
  system: { icon: Info, accent: 'bg-muted text-muted-foreground' },
};

/** Іконка й акцент типу; тип, якого ця збірка ще не знає, виглядає як `system`. */
export function getNotificationMeta(type: string): NotificationMeta {
  return (
    (NOTIFICATION_META as Record<string, NotificationMeta | undefined>)[type] ??
    NOTIFICATION_META.system
  );
}

/** "99+", коли число не вміщується на значок. */
export function formatBadge(count: number, overflow: string): string {
  return count > 99 ? overflow : String(count);
}
