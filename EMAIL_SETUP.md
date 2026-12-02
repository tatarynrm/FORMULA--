# Пошта Formula через ADM.Tools

Для `formulachem.com.ua` використовуються три скриньки:

- `support@formulachem.com.ua` — отримання листів і відповіді з **Адмін-панель → Пошта підтримки**.
- `info@formulachem.com.ua` — основний відправник сайту.
- `register@formulachem.com.ua` — реєстраційні листи та листи про скидання/зміну пароля.

У DNS Cloudflare мають бути MX `@ → mx.services` пріоритет `0`, SPF `v=spf1 include:_spf.ukraine.com.ua ~all`, а також DKIM, який ADM.Tools показує для `hosting._domainkey`. Додайте TXT `_dmarc` зі значенням `v=DMARC1; p=none`. SPF має бути один; якщо додасте інший сервіс для надсилання, об'єднайте дозволи в той самий SPF. Поштова довідка ADM.Tools: [MX](https://www.ukraine.com.ua/wiki/domain/management/mx/set-our/) · [SPF](https://www.ukraine.com.ua/wiki/mail/security/spf/).

## Локальне середовище

У `apps/api/.env` задайте паролі трьох скриньок. Хости та порти відповідають панелі ADM.Tools: `mail.adm.tools`, SMTP 465 SSL, IMAP 993 SSL.

```dotenv
# Основні листи сайту з info@
SMTP_HOST=mail.adm.tools
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=info@formulachem.com.ua
SMTP_PASS=<пароль скриньки info@>
MAIL_FROM=Formula <info@formulachem.com.ua>
MAIL_REPLY_TO=support@formulachem.com.ua

# Welcome, реєстрація та відновлення пароля з register@
AUTH_SMTP_HOST=mail.adm.tools
AUTH_SMTP_PORT=465
AUTH_SMTP_SECURE=true
AUTH_SMTP_USER=register@formulachem.com.ua
AUTH_SMTP_PASS=<пароль скриньки register@>
AUTH_MAIL_FROM=Formula <register@formulachem.com.ua>

# Читання вхідних і відповіді з support@
MAILBOX_ADDRESS=support@formulachem.com.ua
MAILBOX_IMAP_HOST=mail.adm.tools
MAILBOX_IMAP_PORT=993
MAILBOX_IMAP_USER=support@formulachem.com.ua
MAILBOX_IMAP_PASS=<пароль скриньки support@>
MAILBOX_SMTP_HOST=mail.adm.tools
MAILBOX_SMTP_PORT=465
MAILBOX_SMTP_USER=support@formulachem.com.ua
MAILBOX_SMTP_PASS=<пароль скриньки support@>
```

Замість тексту в `<...>` вставте справжні паролі. Не додавайте лапки навколо значень, не надсилайте паролі в чат і не комітьте `.env`.

Якщо файла ще немає, створіть його з шаблону:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
```

Після зміни env перезапустіть локальний API. Листи про акаунт використовують AUTH SMTP (register@); решта системної пошти використовує SMTP (info@). Відповіді на welcome/reset-листи адресуються на support@.

## Production на Docker

На сервері відредагуйте `/opt/formula/.env.production` і внесіть ті самі значення. Файл має бути доступний лише власнику:

```bash
cd /opt/formula
nano .env.production
chmod 600 .env.production
bash deploy/deploy.sh
```

Після перезапуску перевірте:

1. Лист після реєстрації надходить із `register@`.
2. Форма «Забули пароль?» надсилає лист із `register@`.
3. Вхідний лист на `support@` видно в **Адмін-панель → Пошта підтримки**, відповідь відправляється й зберігається у Sent.
4. Перевірте Spam/Junk, якщо лист не з'явився у вхідних.

Для журналу API:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production logs --tail=100 api
```

## Новинні розсилки

Не надсилайте масові новини через поштові скриньки ADM.Tools. Для відправлення кампаній потрібен окремий email-marketing сервіс та синхронізація згоди/відписки. У проєкті канал `NEWS_SMTP_*` лишається окремим і вимкненим, доки не налаштуєте такий сервіс.
