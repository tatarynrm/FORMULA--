import { z } from 'zod';

/** Необов'язкове налаштування, яке в `.env` може бути й порожнім (`KEY=`), що означає "не задано". */
function optionalText(minLength = 1) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().min(minLength).optional(),
  );
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().optional(),
  COOKIE_DOMAIN: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z
    .string()
    .regex(/^\d+(ms|s|m|h|d)$/)
    .default('15m'),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_REFRESH_TTL: z
    .string()
    .regex(/^\d+(ms|s|m|h|d)$/)
    .default('7d'),
  // Де лежать завантажені файли. Відносні шляхи рахуються від робочої теки api.
  // Із STORAGE_DRIVER=s3 ця тека містить лише файли, що завантажуються просто зараз.
  STORAGE_DIR: z.string().min(1).default('./storage'),
  SITE_MEDIA_DIR: z.string().min(1).default('./storage/uploads'),
  // local: файли на цьому сервері; s3: S3-сумісний bucket; adm: CDN Storage API від ADM.Tools.
  STORAGE_DRIVER: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.enum(['local', 's3', 'adm']).default('local'),
  ),
  ADM_STORAGE_HOST: optionalText(),
  ADM_STORAGE_USER: optionalText(),
  ADM_STORAGE_PASSWORD: optionalText(),
  // Адреса S3 API провайдера; для самого AWS S3 лишіть порожнім.
  S3_ENDPOINT: optionalText(),
  // Cloudflare R2 використовує `auto`; AWS та інші потребують назву свого регіону.
  S3_REGION: optionalText().transform((value) => value ?? 'auto'),
  S3_BUCKET: optionalText(),
  S3_ACCESS_KEY_ID: optionalText(),
  S3_SECRET_ACCESS_KEY: optionalText(),
  // Bucket у шляху замість імені хоста (потрібно для власних серверів, як-от MinIO).
  S3_FORCE_PATH_STYLE: z.preprocess((value) => value === 'true' || value === '1', z.boolean()),
  // Відеолекції в Bunny Stream. Потрібні всі три ключі разом, без них відео вантажаться
  // звичайними файлами (зручно для розробки). У веб їх не передавати: ключ api секретний.
  BUNNY_STREAM_LIBRARY_ID: optionalText(),
  BUNNY_STREAM_API_KEY: optionalText(),
  // Ключ "Embed View Token Authentication" бібліотеки (Stream -> бібліотека -> Security).
  BUNNY_STREAM_TOKEN_KEY: optionalText(),
  // Лише для тестів з підміною сервера.
  BUNNY_STREAM_API_URL: optionalText().transform((value) =>
    (value ?? 'https://video.bunnycdn.com').replace(/\/+$/, ''),
  ),
  BUNNY_STREAM_EMBED_URL: optionalText().transform((value) =>
    (value ?? 'https://iframe.mediadelivery.net').replace(/\/+$/, ''),
  ),
  // Куди браузери звертаються до цього api (без слеша в кінці); Google надсилає сюди callback входу.
  API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),
  // Куди відправити браузер після входу через Google; якщо не задано, перший origin з CORS.
  WEB_URL: z.string().url().optional(),
  // Обидва або жодного: вхід через Google вимкнено, доки не задано обидва.
  GOOGLE_CLIENT_ID: optionalText(),
  GOOGLE_CLIENT_SECRET: optionalText(),
  // Telegram-бот "Formula". Усе, що з ним пов'язано, вимкнено, доки не задано token.
  TELEGRAM_BOT_TOKEN: optionalText(),
  // Ім'я бота без @ (для посилання "відкрити бота"); якщо не задано, шукається через getMe.
  TELEGRAM_BOT_USERNAME: optionalText().transform((value) => value?.replace(/^@/, '')),
  // polling: api сам питає Telegram про оновлення (публічна адреса не потрібна, лише ОДИН екземпляр api).
  // webhook: Telegram викликає POST /api/messengers/telegram/webhook (потрібен API_PUBLIC_URL по https).
  TELEGRAM_MODE: z.enum(['polling', 'webhook']).default('polling'),
  // Секрет, який Telegram надсилає з кожним викликом webhook; без нього webhook закритий.
  TELEGRAM_WEBHOOK_SECRET: optionalText(16),
  // Відправлення системних листів через SMTP доменної пошти.
  SMTP_HOST: optionalText(),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_SECURE: z.preprocess((value) => value === 'true' || value === '1', z.boolean()),
  SMTP_USER: optionalText(),
  SMTP_PASS: optionalText(),
  // Відправник, якого бачать люди, наприклад `Formula <info@palamarm.shop>`.
  MAIL_FROM: optionalText(),
  // Куди йдуть відповіді, наприклад support@formulachem.com.ua.
  MAIL_REPLY_TO: optionalText(),
  AUTH_SMTP_HOST: optionalText(),
  AUTH_SMTP_PORT: z.coerce.number().int().positive().default(465),
  AUTH_SMTP_SECURE: z.preprocess((value) => value === 'true' || value === '1', z.boolean()),
  AUTH_SMTP_USER: optionalText(),
  AUTH_SMTP_PASS: optionalText(),
  AUTH_MAIL_FROM: optionalText(),
  // Масові новини надсилаються лише через окремий сервіс кампаній, не через ZeptoMail.
  NEWS_SMTP_HOST: optionalText(),
  NEWS_SMTP_PORT: z.coerce.number().int().positive().default(465),
  NEWS_SMTP_SECURE: z.preprocess((value) => value === 'true' || value === '1', z.boolean()),
  NEWS_SMTP_USER: optionalText(),
  NEWS_SMTP_PASS: optionalText(),
  NEWS_MAIL_FROM: optionalText(),
  MAILBOX_ADDRESS: optionalText(),
  MAILBOX_IMAP_HOST: optionalText(),
  MAILBOX_IMAP_PORT: z.coerce.number().int().positive().default(993),
  MAILBOX_IMAP_USER: optionalText(),
  MAILBOX_IMAP_PASS: optionalText(),
  MAILBOX_SMTP_HOST: optionalText(),
  MAILBOX_SMTP_PORT: z.coerce.number().int().positive().default(465),
  MAILBOX_SMTP_USER: optionalText(),
  MAILBOX_SMTP_PASS: optionalText(),
  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
});

export type Env = z.infer<typeof envSchema>;

/** Використовується в `ConfigModule.forRoot({ validate })`. Кидає виняток при першому ж некоректному старті. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema
    .superRefine((env, context) => {
      const bunny = [
        'BUNNY_STREAM_LIBRARY_ID',
        'BUNNY_STREAM_API_KEY',
        'BUNNY_STREAM_TOKEN_KEY',
      ] as const;
      if (bunny.some((key) => env[key])) {
        for (const key of bunny) {
          if (!env[key]) {
            context.addIssue({
              code: 'custom',
              path: [key],
              message: 'is required when any other BUNNY_STREAM_* key is set',
            });
          }
        }
      }
    })
    .superRefine((env, context) => {
      if (env.STORAGE_DRIVER !== 's3') return;
      for (const key of ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const) {
        if (!env[key]) {
          context.addIssue({
            code: 'custom',
            path: [key],
            message: 'is required when STORAGE_DRIVER=s3',
          });
        }
      }
    })
    .superRefine((env, context) => {
      if (env.NODE_ENV === 'production' && env.STORAGE_DRIVER === 'local') {
        context.addIssue({
          code: 'custom',
          path: ['STORAGE_DRIVER'],
          message: 'production requires remote storage (adm or s3); local file storage is disabled',
        });
      }
    })
    .superRefine((env, context) => {
      if (env.STORAGE_DRIVER !== 'adm') return;
      for (const key of ['ADM_STORAGE_HOST', 'ADM_STORAGE_USER', 'ADM_STORAGE_PASSWORD'] as const) {
        if (!env[key]) {
          context.addIssue({
            code: 'custom',
            path: [key],
            message: 'is required when STORAGE_DRIVER=adm',
          });
        }
      }
    })
    .superRefine((env, context) => {
      const smtp = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'] as const;
      if (env.SMTP_HOST || env.SMTP_PASS) {
        for (const key of smtp) {
          if (!env[key])
            context.addIssue({ code: 'custom', path: [key], message: 'required for SMTP sending' });
        }
      }
      const authSmtp = [
        'AUTH_SMTP_HOST',
        'AUTH_SMTP_USER',
        'AUTH_SMTP_PASS',
        'AUTH_MAIL_FROM',
      ] as const;
      if (env.AUTH_SMTP_HOST || env.AUTH_SMTP_PASS) {
        for (const key of authSmtp) {
          if (!env[key]) {
            context.addIssue({
              code: 'custom',
              path: [key],
              message: 'required for account email sending',
            });
          }
        }
      }
      const newsSmtp = [
        'NEWS_SMTP_HOST',
        'NEWS_SMTP_USER',
        'NEWS_SMTP_PASS',
        'NEWS_MAIL_FROM',
      ] as const;
      if (env.NEWS_SMTP_HOST || env.NEWS_SMTP_PASS) {
        for (const key of newsSmtp) {
          if (!env[key])
            context.addIssue({
              code: 'custom',
              path: [key],
              message: 'required for campaign email sending',
            });
        }
      }
      const mailbox = [
        'MAILBOX_ADDRESS',
        'MAILBOX_IMAP_HOST',
        'MAILBOX_IMAP_USER',
        'MAILBOX_IMAP_PASS',
        'MAILBOX_SMTP_HOST',
        'MAILBOX_SMTP_USER',
        'MAILBOX_SMTP_PASS',
      ] as const;
      if (
        env.MAILBOX_IMAP_HOST ||
        env.MAILBOX_IMAP_PASS ||
        env.MAILBOX_SMTP_HOST ||
        env.MAILBOX_SMTP_PASS
      ) {
        for (const key of mailbox) {
          if (!env[key])
            context.addIssue({
              code: 'custom',
              path: [key],
              message: 'required for the admin mailbox',
            });
        }
      }
    })
    .safeParse(config);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${issues}`);
  }

  return result.data;
}
