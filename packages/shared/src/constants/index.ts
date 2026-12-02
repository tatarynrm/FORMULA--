export const API_PREFIX = 'api';

/** Машинозчитувані коди помилок у `ApiErrorResponse.error.code`. */
export const ERROR_CODES = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  // Проходження тесту: клієнт реагує на кожен по-різному, тому в них свої коди.
  /** Спробу вже завершено (тут або на іншому пристрої). */
  ATTEMPT_FINISHED: 'ATTEMPT_FINISHED',
  /** Ліміт часу спроби вичерпано: відповіді більше не приймаються. */
  TIME_OVER: 'TIME_OVER',
  /** Коли пояснення ввімкнені, відповідь після надання змінити не можна. */
  ANSWER_FINAL: 'ANSWER_FINAL',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  INTERNAL: 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  // Коди, специфічні для auth, щоб клієнт міг показати точне локалізоване повідомлення.
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

export const AUTH = {
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_LENGTH: 72,
  NAME_MIN_LENGTH: 2,
  NAME_MAX_LENGTH: 100,
  SURNAME_MIN_LENGTH: 2,
  SURNAME_MAX_LENGTH: 100,
} as const;

/** httpOnly cookies, які ставить api. Web proxy лише перевіряє, що refresh cookie є. */
export const AUTH_COOKIES = {
  ACCESS: 'access_token',
  REFRESH: 'refresh_token',
} as const;

export const USER_ROLES = ['student', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** `superadmin` може все; `subadmin` користується лише розділами, які йому надали. */
export const ADMIN_LEVELS = ['superadmin', 'subadmin'] as const;
export type AdminLevel = (typeof ADMIN_LEVELS)[number];

/** Для кого призначений пункт меню. */
export const MENU_AUDIENCES = ['student', 'admin'] as const;
export type MenuAudience = (typeof MENU_AUDIENCES)[number];

/** Іконки, які може мати пункт меню. Web-застосунок зіставляє кожну назву з SVG. */
export const MENU_ICONS = [
  'home',
  'book-open',
  'book',
  'amps',
  'saved',
  'students',
  'team',
  'menu',
  'file',
  'test',
  'bell',
  'chat',
  'star',
] as const;
export type MenuIcon = (typeof MENU_ICONS)[number];

/** `link` відкриває шлях сайту, `page` відкриває сторінку, текст якої пише superadmin. */
export const MENU_ITEM_KINDS = ['link', 'page'] as const;
export type MenuItemKind = (typeof MENU_ITEM_KINDS)[number];

export const MENU = {
  LABEL_MAX_LENGTH: 40,
  HREF_MAX_LENGTH: 200,
  PAGE_MAX_LENGTH: 200_000,
} as const;

export const INSTITUTION_KINDS = ['university', 'other'] as const;
export type InstitutionKind = (typeof INSTITUTION_KINDS)[number];

/** Відстеження онлайну (див. модуль presence в api). */
export const PRESENCE = {
  /** Користувач, якого бачили протягом стількох секунд, вважається онлайн. */
  ONLINE_WINDOW_SECONDS: 300,
  /** Пауза довша за це починає нову сесію в історії. */
  SESSION_GAP_SECONDS: 900,
} as const;

export const PROFILE = {
  INSTITUTION_MAX_LENGTH: 200,
} as const;

/** Месенджери, якими людина може сказати, що користується (профіль, «як зі мною зв'язатися»). Додай сюди, щоб запропонувати новий. */
export const MESSENGERS = ['viber', 'whatsapp', 'telegram'] as const;
export type Messenger = (typeof MESSENGERS)[number];

/**
 * Месенджери, які можна підключити через бота, щоб акаунт отримував сповіщення і там.
 * Кожному потрібен свій provider в api (`modules/messengers`); першим іде Telegram.
 */
export const MESSENGER_BOTS = ['telegram'] as const;
export type MessengerBot = (typeof MESSENGER_BOTS)[number];

/** Telegram username (без `@`): від 5 до 32 літер, цифр і підкреслень, починається з літери. */
export const TELEGRAM_USERNAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{4,31}$/;

export const MESSENGER_LINK = {
  /** Посилання для підключення (одноразовий token) діє стільки часу. */
  TOKEN_TTL_MINUTES: 15,
} as const;

/**
 * Про що сповіщення. Web вибирає іконку за типом; майбутні канали (Telegram, email)
 * можуть фільтрувати за ним. `system` для всього, що ще не має власного типу.
 */
export const NOTIFICATION_TYPES = [
  /** Адмін: ситуаційна спроба чекає на перевірку. */
  'review_pending',
  /** Студент: адмін оцінив його ситуаційну спробу. */
  'review_done',
  /** Студент: адмін відкрив йому предмет або підтеми. */
  'access_granted',
  /** Студент: новина, яку адмін надіслав усім. */
  'news',
  /** Обидва: нове повідомлення в чаті підтримки. */
  'chat_message',
  /** Адмін: відвідувач залишив відгук, що чекає на модерацію. */
  'testimonial_pending',
  /** Студент: адмін опублікував або відхилив його відгук. */
  'testimonial_result',
  'system',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATIONS = {
  TITLE_MAX_LENGTH: 120,
  BODY_MAX_LENGTH: 2000,
  LINK_MAX_LENGTH: 200,
  PAGE_SIZE: 20,
} as const;

/** Розмова з підтримкою `open`, доки адмін її не закриє; нове повідомлення студента відкриває її знову. */
export const CHAT_STATUSES = ['open', 'closed'] as const;
export type ChatStatus = (typeof CHAT_STATUSES)[number];

/** Хто написав повідомлення в чаті: студент чи хтось із команди підтримки. */
export const CHAT_SENDER_ROLES = ['student', 'support'] as const;
export type ChatSenderRole = (typeof CHAT_SENDER_ROLES)[number];

export const CHAT = {
  MESSAGE_MAX_LENGTH: 4000,
  /** Повідомлень на сторінку (спершу найновіші, старіші підвантажуються при скролі). */
  PAGE_SIZE: 50,
  /** Як довго «друкує...» лишається на екрані після останньої події набору. */
  TYPING_TTL_MS: 4000,
  /** Клієнт шле подію набору не частіше ніж так. */
  TYPING_THROTTLE_MS: 2500,
} as const;

/** Відгук чекає як `pending`, доки адмін його не опублікує (`approved`) або не відхилить (`rejected`). */
export const TESTIMONIAL_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type TestimonialStatus = (typeof TESTIMONIAL_STATUSES)[number];

export const TESTIMONIALS = {
  TEXT_MIN_LENGTH: 10,
  TEXT_MAX_LENGTH: 1500,
  RATING_MIN: 1,
  RATING_MAX: 5,
  /** Скільки опублікованих відгуків вантажить лендинг. */
  PUBLIC_LIMIT: 60,
  /** Гість (без акаунта) може надіслати стільки на годину з однієї адреси. */
  GUEST_PER_HOUR: 3,
} as const;

/** Живі оновлення (сповіщення, чат) приходять одним потоком Server-Sent Events на вкладку. */
export const REALTIME = {
  /** Відносно базового URL api (`NEXT_PUBLIC_API_URL`). */
  PATH: '/events',
  /** Api шле коментар із такою періодичністю, щоб проксі тримали потік відкритим. */
  KEEPALIVE_MS: 25_000,
  /** Перша затримка перепідключення клієнта; далі подвоюється до 30 с. */
  RETRY_MS: 3000,
} as const;
export * from './content.js';
export * from './study.js';
