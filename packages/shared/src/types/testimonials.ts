import type { TestimonialStatus } from '../constants/index.js';

/** Опублікований відгук у тому вигляді, як його показує лендинг (без даних акаунта). */
export interface PublicTestimonial {
  id: string;
  /** "Ім'я Прізвище". */
  authorName: string;
  text: string;
  /** Від 1 до 5 зірок. */
  rating: number;
  createdAt: string;
  /** У автора є фото профілю: воно віддається за `GET /testimonials/:id/avatar`. */
  hasAvatar: boolean;
}

/** Один відгук у списку модерації. */
export interface AdminTestimonial {
  id: string;
  status: TestimonialStatus;
  name: string;
  surname: string;
  /** Як зв'язатися з автором. Бачать лише адміни, на сайті цього ніколи не показують. */
  email: string;
  /** `+380 98 938 55 85` або `null`, якщо автор не залишив номера. */
  phone: string | null;
  text: string;
  rating: number;
  /** Автор, що ввійшов в акаунт; `null` для гостя або коли акаунта вже немає. */
  author: { id: string; email: string } | null;
  /** Фото профілю автора (відкривається за `/files/:id`); `null` для гостей. */
  avatarFileId: string | null;
  createdAt: string;
  /** Виставляється, коли адмін змінив текст або ім'я. */
  editedAt: string | null;
  moderatedAt: string | null;
  moderatedBy: { id: string; name: string } | null;
}

export interface TestimonialCounts {
  pending: number;
  approved: number;
  rejected: number;
}

/** Що автор, який ввійшов в акаунт, бачить зі своїх відгуків. */
export interface MyTestimonial {
  id: string;
  text: string;
  rating: number;
  status: TestimonialStatus;
  createdAt: string;
}

export interface SubmitTestimonialResult {
  id: string;
  status: TestimonialStatus;
}
