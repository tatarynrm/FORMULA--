# Пошта Formula на `palamarm.shop`

## Рекомендована схема в екосистемі Zoho

- **Zoho Mail** — скринька `support@palamarm.shop`: читати й відповідати в адмінці.
- **ZeptoMail** — системні листи від `info@palamarm.shop`: привітання після реєстрації, скидання пароля та сповіщення про зміну пароля.
- **Zoho Campaigns** — новини та маркетингові розсилки підписникам.

Це окремі продукти одного постачальника. Не надсилайте новини через Zoho Mail: для звичайної пошти діє динамічний ліміт зовнішніх листів, а bulk/burst розсилки не підтримуються. ZeptoMail призначений для транзакційних повідомлень. Новинна розсилка з адмінки сайту лишається вимкненою, доки не буде окремо підключено Campaigns API.

## 1. Створіть скриньку support

У Zoho Mail додайте домен `palamarm.shop`, підтвердьте його та створіть `support@palamarm.shop`. Для читання листів сайтом потрібен тариф Zoho Mail з IMAP; безкоштовний тариф може не давати IMAP-доступу. Увімкніть IMAP та створіть пароль застосунку, якщо Zoho вимагає його для поштових клієнтів.

Точні назви серверів залежать від датацентру вашого облікового запису. Звірте їх у Zoho Mail Admin Console, особливо якщо акаунт не в датацентрі США:

- IMAP: зазвичай `imappro.zoho.com`, порт `993`, TLS.
- SMTP для відповідей: зазвичай `smtppro.zoho.com`, порт `465`, TLS.

## 2. Налаштуйте відправника системних листів

У ZeptoMail створіть Mail Agent для транзакційної пошти, додайте та підтвердьте домен відправника. Скопіюйте SMTP credentials із налаштувань SMTP/API цього агента. Це **не пароль від скриньки Zoho**. Опублікуйте DKIM та інші DNS-записи, які покаже панель, перед тестовим надсиланням.

Зазвичай ZeptoMail SMTP: `smtp.zeptomail.com`, порт `465` з TLS або `587` з STARTTLS. Використовуйте значення та логін, показані саме у вашому ZeptoMail акаунті.

## 3. DNS домену

У DNS-панелі домену додайте записи, які Zoho Mail і ZeptoMail показують для верифікації, MX, DKIM і SPF. MX мають вести лише до Zoho Mail. Якщо для домену вже є SPF, об'єднайте дозволених відправників в один TXT-запис SPF — не створюйте другий. Додайте DMARC спершу з політикою моніторингу, а після перевірки звітів можна посилити її.

Не копіюйте DNS значення з чужих інструкцій: MX та DKIM залежать від регіону і налаштувань акаунта.

## 4. Заповніть env локально

Скопіюйте приклад, якщо ще не створили локальний env:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
```

У `apps/api/.env` заповніть:

```dotenv
# Системні листи через ZeptoMail
SMTP_HOST=smtp.zeptomail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=<SMTP username з ZeptoMail>
SMTP_PASS=<SMTP password з ZeptoMail>
MAIL_FROM=Formula <info@palamarm.shop>
MAIL_REPLY_TO=support@palamarm.shop

# Скринька підтримки через Zoho Mail
MAILBOX_ADDRESS=support@palamarm.shop
MAILBOX_IMAP_HOST=imappro.zoho.com
MAILBOX_IMAP_PORT=993
MAILBOX_IMAP_USER=support@palamarm.shop
MAILBOX_IMAP_PASS=<пароль застосунку Zoho Mail>
MAILBOX_SMTP_HOST=smtppro.zoho.com
MAILBOX_SMTP_PORT=465
MAILBOX_SMTP_USER=support@palamarm.shop
MAILBOX_SMTP_PASS=<пароль застосунку Zoho Mail>

# Не заповнювати ZeptoMail: масові новини мають окремий канал
NEWS_SMTP_HOST=
NEWS_SMTP_PORT=465
NEWS_SMTP_SECURE=true
NEWS_SMTP_USER=
NEWS_SMTP_PASS=
NEWS_MAIL_FROM=
```

Якщо Zoho показує інші IMAP/SMTP hostname для вашого датацентру — замініть їх на значення з панелі Zoho. Не вставляйте секрети в чат і не додавайте `.env` до Git.

## 5. Production на Docker

На сервері редагуйте `/opt/formula/.env.production` — не `apps/api/.env`:

```bash
cd /opt/formula
nano .env.production
chmod 600 .env.production
bash deploy/deploy.sh
```

Перенесіть туди ті самі значення. Після деплою перевірте реєстраційний лист, запит відновлення пароля та вхідний лист у **Адмін-панель → Пошта підтримки**. Логи API:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production logs --tail=100 api
```

## 6. Новини через Zoho Campaigns

Підтвердьте домен відправника у Campaigns, синхронізуйте список лише тих користувачів, які дали згоду на новини, і надсилайте кампанії з Zoho Campaigns. Відписка має синхронізуватися назад із сайтом. Поточний SMTP-розсилальник сайту не використовує ZeptoMail і не вмикається через `NEWS_SMTP_*` без окремого сумісного сервісу. Щоб створювати та надсилати кампанії прямо з адмінки Formula, потрібна окрема інтеграція з Campaigns API та синхронізація consent/unsubscribe.

## Що вже підтримує сайт

- Welcome-лист після реєстрації.
- Листи про скидання та зміну пароля.
- Читання листів support і відповіді з адмін-панелі через Zoho IMAP/SMTP.
- `MAIL_REPLY_TO` спрямовує відповіді на `support@palamarm.shop`.

Паролі пошти читає лише API на сервері. Вони не мають потрапляти в браузерні змінні `NEXT_PUBLIC_*` або Git.
