# Деплой Formula у Docker

Увесь прод працює в Docker на одному сервері: nginx (TLS від Let's Encrypt), web (Next.js), api (NestJS), PostgreSQL і Redis. Назовні відкриті тільки порти 80 і 443.

```
formulachem.com.ua       ──► nginx ──► web   (і /api/* ──► api)
api.formulachem.com.ua   ──► nginx ──► api   (решта шляхів переадресовується на formulachem.com.ua)
www.formulachem.com.ua   ──► nginx ──► переадресація на formulachem.com.ua
```

> **Піддомен `api.` треба зберегти.** Картинки в уроках і сторінках меню записані в базі з повною адресою `https://api.formulachem.com.ua/api/files/...`. На нього ж налаштовані Google-вхід, Telegram і посилання в уже надісланих листах.

**Хостинг:** потрібен VPS або виділений сервер з root-доступом (Ubuntu 22.04/24.04). Звичайний shared-хостинг Docker не запускає. Мінімум 2 vCPU, 2 ГБ RAM (краще 4) і диск із запасом під відео та бекапи (відео може бути до 1 ГБ кожне).

Переносите сайт із діючого сервера? Пройдіть кроки 1–3, а далі одразу [розділ «Перенесення»](#перенесення-зі-старого-сервера-pm2).

---

## 1. Сервер

```bash
apt update && apt upgrade -y
apt install -y ca-certificates curl git ufw
curl -fsSL https://get.docker.com | sh
docker compose version

ufw allow OpenSSH
ufw allow 80,443/tcp
ufw enable
```

Якщо RAM 2 ГБ або менше, додайте swap, інакше збірка Next.js може впасти:

```bash
fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 2. Код

```bash
git clone <адреса-репозиторію> /opt/formula
cd /opt/formula
```

Для приватного репозиторію додайте на сервер deploy key. Усі наступні команди виконуються з `/opt/formula`.

## 3. Налаштування `.env.production`

```bash
cp .env.production.example .env.production
chmod 600 .env.production
nano .env.production
```

Секрети:

```bash
echo "POSTGRES_PASSWORD=$(openssl rand -hex 32)"
echo "JWT_ACCESS_SECRET=$(openssl rand -hex 48)"
echo "JWT_REFRESH_SECRET=$(openssl rand -hex 48)"
echo "TELEGRAM_WEBHOOK_SECRET=$(openssl rand -hex 24)"
```

| Змінна                                     | Значення для цього сайту                                          |
| ------------------------------------------ | ----------------------------------------------------------------- |
| `DOMAIN`                                   | `formulachem.com.ua`                                              |
| `API_DOMAIN`                               | `api.formulachem.com.ua`                                          |
| `WWW_DOMAIN`                               | `www.formulachem.com.ua` (або порожньо)                           |
| `COOKIE_DOMAIN`                            | `formulachem.com.ua` (без нього після входу сайт вас «не бачить») |
| `LETSENCRYPT_EMAIL`                        | ваша пошта                                                        |
| `POSTGRES_PASSWORD`                        | тільки літери й цифри (`openssl rand -hex 32`, **не** `-base64`)  |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`  | два різні секрети; при перенесенні візьміть старі                 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth client типу Web application                                 |
| `TELEGRAM_*`, `RESEND_API_KEY`, `MAIL_*`   | необов'язково; порожній токен чи ключ вимикає функцію             |

У Google Cloud Console → Credentials → ваш OAuth client → **Authorized redirect URIs** має бути точно:

```
https://api.formulachem.com.ua/api/auth/google/callback
```

Скрипти деплою перевіряють `.env.production` і зупиняються з поясненням, якщо щось не так.

## 4. DNS і сертифікат

A-записи `@`, `api` і `www` мають вказувати на IP сервера. Якщо є AAAA-записи на стару адресу, видаліть їх. Перевірка:

```bash
dig +short formulachem.com.ua api.formulachem.com.ua www.formulachem.com.ua
```

Один сертифікат покриває всі три імена:

```bash
STAGING=1 bash deploy/init-letsencrypt.sh   # репетиція, не витрачає ліміти Let's Encrypt
bash deploy/init-letsencrypt.sh             # справжній сертифікат
```

Далі він оновлюється сам: контейнер `certbot` перевіряє його двічі на добу, nginx перечитує кожні 6 годин.

## 5. Запуск

```bash
bash deploy/deploy.sh
```

Скрипт перевіряє налаштування, збирає образи, робить бекап (якщо база вже працює), застосовує міграції, перезапускає сервіси й чекає, поки вони стануть healthy. Якщо збірка або міграція впала, попередня версія сайту продовжує працювати.

Перевірка:

```bash
curl -s https://api.formulachem.com.ua/api/health   # "status":"ok"
```

Щоб не писати довгу команду щоразу:

```bash
echo "alias fc='docker compose -f /opt/formula/docker-compose.prod.yml --env-file /opt/formula/.env.production'" >> ~/.bashrc && source ~/.bashrc
```

## 6. Перший адмін

Тільки для нового сайту (при перенесенні адміни приїжджають разом із базою). Зареєструйтесь на сайті, а потім:

```bash
fc exec api node scripts/set-role.mjs your@email.com admin
```

---

## Перенесення зі старого сервера (PM2)

Переносяться дві речі: **база даних** і **завантажені файли** (`storage`). Одне без іншого не працює.

### За день до перенесення

Зменшіть TTL DNS-записів `@`, `api`, `www` до 300 секунд.

### Репетиція (старий сайт працює далі)

1. На новому сервері виконайте кроки 1–3. У `.env.production` перенесіть зі старих `apps/api/.env` значення `JWT_*` (тоді нікого не викине з акаунта), `GOOGLE_*`, `RESEND_API_KEY`, `MAIL_*`. **`TELEGRAM_BOT_TOKEN` поки лишіть порожнім:** один бот може працювати тільки з одним сервером.
2. На **старому** сервері, у теці проєкту (скрипт нічого не змінює; якщо там ще нема цього файлу, зробіть `git pull` або скопіюйте його в `deploy/`):

   ```bash
   bash deploy/export-from-old-server.sh
   ```

   Він покаже версію PostgreSQL і кількість файлів. Якщо там версія 17, поставте на новому сервері `POSTGRES_VERSION=17` **до першого запуску**. Для версії 18 чи новішої цей compose не підготовлений.

3. Скопіюйте обидва архіви на новий сервер (виконати на старому):

   ```bash
   scp backups/db-*.sql.gz backups/uploads-*.tar.gz root@<IP-нового>:/opt/formula/backups/
   ```

   Теку спершу створіть на новому сервері: `mkdir -p /opt/formula/backups`.

4. На **новому** сервері, з тимчасовим самопідписаним сертифікатом:

   ```bash
   SELF_SIGNED=1 bash deploy/init-letsencrypt.sh
   bash deploy/restore.sh backups/db-ДАТА.sql.gz backups/uploads-ДАТА.tar.gz
   bash deploy/deploy.sh --no-backup
   ```

5. Перевірте новий сервер до перемикання DNS. На своєму комп'ютері тимчасово додайте в `hosts` (Windows: `C:\Windows\System32\drivers\etc\hosts`):

   ```
   <IP-нового> formulachem.com.ua api.formulachem.com.ua www.formulachem.com.ua
   ```

   Браузер попередить про сертифікат, це очікувано. Перевірте вхід по паролю, уроки з картинками, відео, PDF і адмінку. Потім **приберіть рядок із `hosts`**.

### Перемикання (кілька хвилин простою)

1. Старий сервер: `pm2 stop all`. Після цього дані там більше не змінюються. Повторіть `bash deploy/export-from-old-server.sh` і скопіюйте **свіжі** архіви.
2. Новий сервер: `bash deploy/restore.sh backups/db-СВІЖА.sql.gz backups/uploads-СВІЖІ.tar.gz`.
3. Змініть A-записи `@`, `api`, `www` на IP нового сервера й дочекайтесь, поки `dig +short` покаже нову адресу.
4. Новий сервер: впишіть `TELEGRAM_BOT_TOKEN` (і решту `TELEGRAM_*`), потім:

   ```bash
   bash deploy/init-letsencrypt.sh
   bash deploy/deploy.sh --no-backup
   ```

5. Перевірте: `https://formulachem.com.ua`, вхід по паролю та через Google, картинки в уроках, Telegram-бота (`fc logs api | grep -i telegram`).

Старий сервер не вимикайте кілька днів, але **не запускайте там api знову**: дані розійдуться, а бот почне конфліктувати. Якщо щось пішло не так і на новому сервері ще ніхто нічого не створив, поверніть DNS назад і виконайте там `pm2 start all`.

---

## Оновлення сайту

```bash
cd /opt/formula
bash deploy/deploy.sh --pull
```

Простій становить кілька секунд. Зміна домену чи `GOOGLE_SITE_VERIFICATION` теж потребує `deploy.sh`: ці значення вшиваються в збірку сайту.

**Відкат коду:** `git checkout <попередній-коміт> && bash deploy/deploy.sh`. Міграції бази назад не відкочуються. Якщо вони зламали дані, відновіть бекап, який `deploy.sh` зробив перед ними.

## Бекапи

```bash
bash deploy/backup.sh        # у ./backups: база + файли, зберігаються 14 днів
```

Щоночі (`crontab -e`):

```
0 3 * * * cd /opt/formula && bash deploy/backup.sh >> /var/log/formula-backup.log 2>&1
```

- Копії на тому самому сервері не врятують, якщо пропаде сервер. Відправляйте теку `backups/` кудись назовні (rclone в S3 чи інше хмарне сховище).
- Кожен бекап містить **усі** завантажені файли. Коли відео стане багато, стежте за диском (`df -h`) і зменшіть `KEEP_DAYS`.
- `.env.production` у бекап не входить. Збережіть його копію в менеджері паролів.

Відновлення (замінює поточні дані, перед цим сам робить їх копію):

```bash
bash deploy/restore.sh backups/db-ДАТА.sql.gz backups/uploads-ДАТА.tar.gz
bash deploy/deploy.sh --no-backup
```

## Діагностика

```bash
fc ps                       # усі сервіси мають бути Up / healthy (migrate завершується, це нормально)
fc logs -f api              # бекенд
fc logs -f web              # Next.js
fc logs -f nginx            # 502/504
fc logs certbot             # сертифікат
fc exec postgres psql -U formula formula
df -h && docker system df   # місце на диску
```

| Симптом                                       | Що перевірити                                                                     |
| --------------------------------------------- | --------------------------------------------------------------------------------- |
| `502 Bad Gateway`                             | `fc ps`, `fc logs api`                                                            |
| `init-letsencrypt.sh` отримав відмову         | усі домени вказують на цей сервер, порт 80 відкритий, нема зайвих AAAA-записів    |
| Вхід проходить, але сайт знову просить увійти | `COOKIE_DOMAIN`                                                                   |
| Google: `redirect_uri_mismatch`               | у Console є точно `https://<API_DOMAIN>/api/auth/google/callback`                 |
| Збірка падає або сервер «зависає»             | мало RAM: swap із кроку 1                                                         |
| `password authentication failed`              | `POSTGRES_PASSWORD` змінили після першого запуску; пароль бази задається один раз |

> `deploy/redeploy.sh` (`npm run redeploy`) призначений для старої схеми з PM2. Для Docker використовуйте `deploy/deploy.sh`.

> **Не виконуйте `fc down -v`:** прапорець `-v` видаляє базу й усі завантажені файли.
