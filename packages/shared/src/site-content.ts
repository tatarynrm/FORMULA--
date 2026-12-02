/**
 * Редаговані тексти публічного сайту. Цей опис це єдине джерело правди: api перевіряє за ним
 * збережену секцію, а адмін-панель будує з нього свої форми.
 *
 * Тексти за замовчуванням лежать у web-словнику; база зберігає лише ті секції, які адмін
 * змінив. Новий текст: додай його в `SiteContent`, у `SITE_SECTIONS` і в web-дефолти.
 */

export interface SiteContent {
  seo: { title: string; description: string };
  header: {
    advantages: string;
    about: string;
    formats: string;
    reviews: string;
    contacts: string;
  };
  hero: {
    badges: string[];
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
  };
  keyNumbers: { items: { value: string; label: string }[] };
  advantages: {
    title: string;
    cta: string;
    items: { title: string; description: string }[];
    previewName: string;
    previewCourse: string;
    previewToastTitle: string;
    previewToastBody: string;
  };
  learningFormats: {
    title: string;
    detailsCta: string;
    items: { name: string; badge: string; description: string; features: string[] }[];
  };
  aboutAuthor: {
    title: string;
    paragraphs: string[];
    stats: { value: string; label: string }[];
    photoFileId: string;
  };
  trialLessons: {
    title: string;
    cta: string;
    items: {
      title: string;
      description: string;
      duration: string;
      durationMode: 'auto' | 'manual';
      videoUrl: string;
      videoFileId: string;
      posterFileId: string;
    }[];
  };
  resultsReviews: {
    title: string;
    emptyTitle: string;
    emptyHint: string;
    leaveReviewTitle: string;
    leaveReviewHint: string;
    leaveReviewCta: string;
  };
  faq: { title: string; items: { question: string; answer: string }[] };
  social: {
    title: string;
    subtitle: string;
    open: string;
    channels: { name: string; handle: string; href: string }[];
  };
  footer: {
    description: string;
    navigation: string;
    contacts: string;
    links: { label: string; href: string }[];
    socials: { label: string; href: string }[];
    rights: string;
    privacy: string;
  };
}

export type SiteSectionKey = keyof SiteContent;

interface BaseField {
  key: string;
  label: string;
  hint?: string;
}

export interface SiteTextField extends BaseField {
  kind: 'text' | 'multiline';
  max: number;
  /** Можна лишити порожнім. */
  optional?: boolean;
  /** Значення має відповідати цьому (перевіряється після обрізання пробілів). */
  pattern?: RegExp;
  patternMessage?: string;
}

export interface SiteLinkField extends BaseField {
  kind: 'link';
  optional?: boolean;
}

export interface SiteMediaField extends BaseField {
  kind: 'media';
  mediaType: 'image' | 'video';
  optional?: boolean;
}

export interface SiteSelectField extends BaseField {
  kind: 'select';
  options: { value: string; label: string }[];
  defaultValue: string;
}

/** Список простих рядків (бейджі, абзаци, переваги). */
export interface SiteStringsField extends BaseField {
  kind: 'strings';
  itemLabel: string;
  min: number;
  max: number;
  maxLength: number;
  multiline?: boolean;
}

/** Список карток. Коли `min === max`, кількість карток задана дизайном. */
export interface SiteListField extends BaseField {
  kind: 'list';
  itemLabel: string;
  min: number;
  max: number;
  fields: SiteField[];
}

export type SiteField =
  | SiteTextField
  | SiteLinkField
  | SiteMediaField
  | SiteSelectField
  | SiteStringsField
  | SiteListField;

export interface SiteSection {
  key: SiteSectionKey;
  title: string;
  description: string;
  fields: SiteField[];
}

export const SITE_LINK_MAX_LENGTH = 500;

const text = (
  key: string,
  label: string,
  max = 80,
  extra: Partial<SiteTextField> = {},
): SiteTextField => ({ kind: 'text', key, label, max, ...extra });

const multiline = (
  key: string,
  label: string,
  max = 600,
  extra: Partial<SiteTextField> = {},
): SiteTextField => ({ kind: 'multiline', key, label, max, ...extra });

const link = (key: string, label: string, extra: Partial<SiteLinkField> = {}): SiteLinkField => ({
  kind: 'link',
  key,
  label,
  ...extra,
});

const media = (
  key: string,
  label: string,
  mediaType: SiteMediaField['mediaType'],
  extra: Partial<SiteMediaField> = {},
): SiteMediaField => ({ kind: 'media', key, label, mediaType, optional: true, ...extra });

const select = (
  key: string,
  label: string,
  options: SiteSelectField['options'],
  defaultValue: string,
): SiteSelectField => ({ kind: 'select', key, label, options, defaultValue });

const LINK_HINT = 'Адреса https://…, пошта mailto:…, телефон tel:… або розділ сайту /#faq';

export const SITE_SECTIONS: readonly SiteSection[] = [
  {
    key: 'hero',
    title: 'Перший екран',
    description: 'Те, що людина бачить одразу після відкриття сайту.',
    fields: [
      {
        kind: 'strings',
        key: 'badges',
        label: 'Мітки над заголовком',
        itemLabel: 'Мітка',
        min: 0,
        max: 5,
        maxLength: 40,
      },
      multiline('title', 'Головний заголовок', 160),
      multiline('subtitle', 'Підзаголовок', 400),
      text('primaryCta', 'Головна кнопка', 40),
      text('secondaryCta', 'Друга кнопка', 40),
    ],
  },
  {
    key: 'keyNumbers',
    title: 'Цифри',
    description: 'Три числа під першим екраном.',
    fields: [
      {
        kind: 'list',
        key: 'items',
        label: 'Цифри',
        itemLabel: 'Цифра',
        min: 3,
        max: 3,
        fields: [
          text('value', 'Число', 12, {
            pattern: /^\d{1,7}\D{0,5}$/,
            patternMessage: 'Почніть з числа, наприклад 500+ або 98%',
          }),
          text('label', 'Підпис', 60),
        ],
      },
    ],
  },
  {
    key: 'advantages',
    title: 'Переваги',
    description: 'П’ять карток навколо телефона.',
    fields: [
      multiline('title', 'Заголовок', 160),
      text('cta', 'Кнопка', 40),
      {
        kind: 'list',
        key: 'items',
        label: 'Картки переваг',
        itemLabel: 'Перевага',
        min: 5,
        max: 5,
        fields: [text('title', 'Назва', 80), multiline('description', 'Опис', 300)],
      },
      text('previewName', 'Телефон: ім’я учня у привітанні', 30),
      text('previewCourse', 'Телефон: назва курсу', 40),
      text('previewToastTitle', 'Телефон: заголовок повідомлення', 40),
      text('previewToastBody', 'Телефон: текст повідомлення', 60),
    ],
  },
  {
    key: 'learningFormats',
    title: 'Формати навчання',
    description: 'Картки форматів: індивідуальні, групові тощо.',
    fields: [
      text('title', 'Заголовок', 80),
      text('detailsCta', 'Кнопка на картці', 40),
      {
        kind: 'list',
        key: 'items',
        label: 'Формати',
        itemLabel: 'Формат',
        min: 1,
        max: 12,
        fields: [
          text('name', 'Назва', 40),
          text('badge', 'Мітка (наприклад «1 на 1»)', 20),
          multiline('description', 'Опис', 300),
          {
            kind: 'strings',
            key: 'features',
            label: 'Пункти з галочками',
            itemLabel: 'Пункт',
            min: 0,
            max: 6,
            maxLength: 80,
          },
        ],
      },
    ],
  },
  {
    key: 'aboutAuthor',
    title: 'Про автора',
    description: 'Розповідь про викладача.',
    fields: [
      multiline('title', 'Заголовок', 160),
      {
        kind: 'strings',
        key: 'paragraphs',
        label: 'Абзаци',
        itemLabel: 'Абзац',
        min: 1,
        max: 8,
        maxLength: 800,
        multiline: true,
      },
      {
        kind: 'list',
        key: 'stats',
        label: 'Цифри під розповіддю',
        itemLabel: 'Цифра',
        min: 3,
        max: 3,
        fields: [
          text('value', 'Число', 12, {
            pattern: /^\d{1,7}\D{0,5}$/,
            patternMessage: 'Почніть з числа, наприклад 5+ або 100%',
          }),
          text('label', 'Підпис', 60),
        ],
      },
      media('photoFileId', 'Фото автора', 'image'),
    ],
  },
  {
    key: 'trialLessons',
    title: 'Пробні уроки',
    description: 'Картки пробних уроків. Кнопка «грати» відкриває посилання на відео.',
    fields: [
      text('title', 'Заголовок', 80),
      text('cta', 'Кнопка запису', 40),
      {
        kind: 'list',
        key: 'items',
        label: 'Уроки',
        itemLabel: 'Урок',
        min: 1,
        max: 20,
        fields: [
          text('title', 'Назва уроку', 100),
          multiline('description', 'Опис', 300),
          select(
            'durationMode',
            'Як визначати тривалість',
            [
              { value: 'auto', label: 'Автоматично з відео' },
              { value: 'manual', label: 'Вказати вручну' },
            ],
            'auto',
          ),
          text('duration', 'Тривалість вручну (наприклад «30 хв.»)', 20, { optional: true }),
          link('videoUrl', 'Посилання на відео', {
            optional: true,
            hint: 'Наприклад, відео на YouTube. Якщо порожньо, кнопка нічого не відкриває.',
          }),
          media('videoFileId', 'Відео з файла', 'video'),
          media('posterFileId', 'Фото-прев’ю', 'image'),
        ],
      },
    ],
  },
  {
    key: 'resultsReviews',
    title: 'Відгуки',
    description:
      'Підписи блоку відгуків. Самі відгуки додають відвідувачі, а ви їх схвалюєте в розділі «Відгуки».',
    fields: [
      text('title', 'Заголовок', 80),
      text('emptyTitle', 'Коли відгуків ще нема: заголовок', 80),
      multiline('emptyHint', 'Коли відгуків ще нема: пояснення', 200),
      multiline('leaveReviewTitle', 'Запрошення залишити відгук', 160),
      multiline('leaveReviewHint', 'Пояснення під запрошенням', 200),
      text('leaveReviewCta', 'Кнопка', 40),
    ],
  },
  {
    key: 'faq',
    title: 'Часті запитання (FAQ)',
    description: 'Запитання й відповіді. Google теж може показувати їх у пошуку.',
    fields: [
      text('title', 'Заголовок', 80),
      {
        kind: 'list',
        key: 'items',
        label: 'Запитання',
        itemLabel: 'Запитання',
        min: 1,
        max: 30,
        fields: [text('question', 'Запитання', 200), multiline('answer', 'Відповідь', 2000)],
      },
    ],
  },
  {
    key: 'social',
    title: 'Соцмережі',
    description: 'Блок із посиланнями на Instagram і Telegram.',
    fields: [
      text('title', 'Заголовок', 80),
      multiline('subtitle', 'Підзаголовок', 200, { optional: true }),
      text('open', 'Кнопка переходу', 30),
      {
        kind: 'list',
        key: 'channels',
        label: 'Канали (перший Instagram, другий Telegram)',
        itemLabel: 'Канал',
        min: 2,
        max: 2,
        fields: [
          text('name', 'Назва', 30),
          text('handle', 'Нік (наприклад @formula)', 60),
          link('href', 'Посилання', { hint: LINK_HINT }),
        ],
      },
    ],
  },
  {
    key: 'footer',
    title: 'Підвал сайту',
    description: 'Нижня частина сторінки: опис, навігація та контакти.',
    fields: [
      multiline('description', 'Короткий опис', 300),
      text('navigation', 'Заголовок колонки навігації', 30),
      {
        kind: 'list',
        key: 'links',
        label: 'Посилання навігації',
        itemLabel: 'Посилання',
        min: 0,
        max: 8,
        fields: [text('label', 'Текст', 40), link('href', 'Адреса', { hint: LINK_HINT })],
      },
      text('contacts', 'Заголовок колонки контактів', 30),
      {
        kind: 'list',
        key: 'socials',
        label: 'Контакти',
        itemLabel: 'Контакт',
        min: 0,
        max: 8,
        fields: [text('label', 'Текст', 40), link('href', 'Адреса', { hint: LINK_HINT })],
      },
      text('rights', 'Текст про права (після року й назви)', 80),
      text('privacy', 'Посилання на політику конфіденційності', 60),
    ],
  },
  {
    key: 'header',
    title: 'Верхнє меню',
    description: 'Назви пунктів меню у шапці сайту.',
    fields: [
      text('advantages', 'Пункт «Переваги»', 30),
      text('about', 'Пункт «Про автора»', 30),
      text('formats', 'Пункт «Формати»', 30),
      text('reviews', 'Пункт «Відгуки»', 30),
      text('contacts', 'Пункт «Контакти»', 30),
    ],
  },
  {
    key: 'seo',
    title: 'Google і вкладка браузера',
    description: 'Назва та опис головної сторінки в пошуку. На самій сторінці їх не видно.',
    fields: [
      text('title', 'Назва сторінки', 70, { hint: 'Google показує приблизно 60 символів.' }),
      multiline('description', 'Опис для пошуку', 200, {
        hint: 'Google показує приблизно 160 символів.',
      }),
    ],
  },
];

export const SITE_SECTION_KEYS: readonly SiteSectionKey[] = SITE_SECTIONS.map(({ key }) => key);

export function findSiteSection(key: string): SiteSection | undefined {
  return SITE_SECTIONS.find((section) => section.key === key);
}

export interface SiteContentError {
  /** Шлях через крапки всередині секції, напр. `items.2.answer`. */
  path: string;
  message: string;
}

export type SiteContentResult =
  { ok: true; value: Record<string, unknown> } | { ok: false; errors: SiteContentError[] };

/** Лише адреси, що не можуть виконати код: без `javascript:`, без `data:`, без protocol-relative посилань. */
export function isSafeSiteLink(value: string): boolean {
  if (value.length > SITE_LINK_MAX_LENGTH || /[\s\\<>"]/.test(value)) return false;
  if (value === '#') return true;
  if (value.startsWith('/')) return !value.startsWith('//');
  return /^(https?:\/\/[^/]|mailto:[^@]+@|tel:\+?\d)/i.test(value);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Розриви рядків уніфікуються, тож той самий текст, набраний у Windows і на телефоні, зберігається однаково. */
const clean = (value: string, keepLines: boolean) =>
  (keepLines ? value.replace(/\r\n?/g, '\n') : value.replace(/[\r\n]+/g, ' ')).trim();

function checkString(
  value: unknown,
  rules: { max: number; optional?: boolean; keepLines: boolean },
  path: string,
  errors: SiteContentError[],
): string {
  if (typeof value !== 'string') {
    if (!(rules.optional && value === undefined)) errors.push({ path, message: 'Заповніть поле' });
    return '';
  }
  const result = clean(value, rules.keepLines);
  if (result === '') {
    if (!rules.optional) errors.push({ path, message: 'Заповніть поле' });
  } else if (result.length > rules.max) {
    errors.push({ path, message: `Не більше ${rules.max} символів` });
  }
  return result;
}

function checkCount(
  value: unknown,
  field: SiteStringsField | SiteListField,
  path: string,
  errors: SiteContentError[],
): unknown[] {
  if (!Array.isArray(value)) {
    errors.push({ path, message: 'Очікується список' });
    return [];
  }
  if (value.length < field.min || value.length > field.max) {
    const message =
      field.min === field.max
        ? `Має бути рівно ${field.min}`
        : `Кількість має бути від ${field.min} до ${field.max}`;
    errors.push({ path, message });
    // Завеликий список не обходимо: запит усе одно буде відхилено.
    return value.length > field.max ? [] : value;
  }
  return value;
}

function checkFields(
  fields: readonly SiteField[],
  data: Record<string, unknown>,
  prefix: string,
  errors: SiteContentError[],
): Record<string, unknown> {
  // Копіюються лише описані поля, тож у базу не потрапить нічого несподіваного.
  const result: Record<string, unknown> = {};

  for (const field of fields) {
    const path = `${prefix}${field.key}`;
    const value = data[field.key];

    if (field.kind === 'text' || field.kind === 'multiline') {
      const checked = checkString(
        value,
        { max: field.max, optional: field.optional, keepLines: field.kind === 'multiline' },
        path,
        errors,
      );
      if (checked !== '' && field.pattern && !field.pattern.test(checked)) {
        errors.push({ path, message: field.patternMessage ?? 'Неправильний формат' });
      }
      result[field.key] = checked;
    } else if (field.kind === 'link') {
      const checked = checkString(
        value,
        { max: SITE_LINK_MAX_LENGTH, optional: field.optional, keepLines: false },
        path,
        errors,
      );
      if (checked !== '' && !isSafeSiteLink(checked)) {
        errors.push({ path, message: 'Вкажіть https://…, mailto:…, tel:… або /сторінку' });
      }
      result[field.key] = checked;
    } else if (field.kind === 'media') {
      const checked = checkString(
        value,
        { max: 36, optional: field.optional, keepLines: false },
        path,
        errors,
      );
      if (
        checked &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(checked)
      ) {
        errors.push({ path, message: 'Invalid file id' });
      }
      result[field.key] = checked;
    } else if (field.kind === 'select') {
      const selected = typeof value === 'string' ? value : field.defaultValue;
      if (!field.options.some((option) => option.value === selected)) {
        errors.push({ path, message: 'Оберіть значення зі списку' });
        result[field.key] = field.defaultValue;
      } else {
        result[field.key] = selected;
      }
    } else if (field.kind === 'strings') {
      result[field.key] = checkCount(value, field, path, errors).map((item, index) =>
        checkString(
          item,
          { max: field.maxLength, keepLines: field.multiline === true },
          `${path}.${index}`,
          errors,
        ),
      );
    } else if (field.kind === 'list') {
      result[field.key] = checkCount(value, field, path, errors).map((item, index) =>
        checkFields(field.fields, isRecord(item) ? item : {}, `${path}.${index}.`, errors),
      );
    }
  }

  return result;
}

/** Перевіряє одну секцію і повертає її чисту копію (обрізану, без невідомих полів). */
export function validateSiteSection(section: SiteSection, data: unknown): SiteContentResult {
  if (!isRecord(data)) {
    return { ok: false, errors: [{ path: '', message: 'Неправильні дані розділу' }] };
  }
  const errors: SiteContentError[] = [];
  const value = checkFields(section.fields, data, '', errors);
  return errors.length > 0 ? { ok: false, errors } : { ok: true, value };
}

/**
 * Дефолти, поверх яких накладені збережені секції. Збережена секція, що більше не відповідає
 * опису (після оновлення сайту), відкочується до дефолту, а не ламає сторінку.
 */
export function mergeSiteContent(defaults: SiteContent, saved: SiteContentOverrides): SiteContent {
  const result: Record<string, unknown> = { ...defaults };

  for (const section of SITE_SECTIONS) {
    const override = saved[section.key];
    if (!isRecord(override)) continue;
    // Розгортання поверх дефолту: поле, додане після збереження секції, зберігає свій дефолтний текст.
    const checked = validateSiteSection(section, { ...defaults[section.key], ...override });
    if (checked.ok) result[section.key] = checked.value;
  }

  return result as unknown as SiteContent;
}

/** Що повертає `GET /site-content`: лише секції, які змінив адмін. */
export type SiteContentOverrides = Partial<Record<SiteSectionKey, unknown>>;

export interface AdminSiteSection {
  data: unknown;
  updatedAt: string;
  /** Ім'я адміна, який зберіг; `null`, коли цей акаунт видалено. */
  updatedByName: string | null;
}

/** Що отримує адмін-панель: змінені секції з тим, хто й коли їх змінив. */
export type AdminSiteContent = Partial<Record<SiteSectionKey, AdminSiteSection>>;
