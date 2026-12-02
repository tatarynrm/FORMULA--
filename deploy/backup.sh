#!/usr/bin/env bash
# Бекапить базу І завантажені файли (без файлів записи в базі вказують у нікуди).
#
#   bash deploy/backup.sh
#   BACKUP_DIR=/opt/backups KEEP_DAYS=30 bash deploy/backup.sh
#
# Cron, щоночі о 03:00 (crontab -e):
#   0 3 * * * cd /opt/formula && bash deploy/backup.sh >> /var/log/formula-backup.log 2>&1
#
# Копії на тому самому сервері не переживуть втрату сервера: надсилай їх ще кудись.
set -euo pipefail
# shellcheck source=deploy/lib.sh
. "$(dirname "$0")/lib.sh"

require_env_file

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%F_%H%M%S)"

# Бекапи містять персональні дані: читати може лише власник.
umask 077
mkdir -p "$BACKUP_DIR"

DB_FILE="$BACKUP_DIR/db-$STAMP.sql.gz"
FILES_FILE="$BACKUP_DIR/uploads-$STAMP.tar.gz"
# Недописаний архів не має виглядати як нормальний бекап.
trap 'rm -f "$DB_FILE.part" "$FILES_FILE.part"' EXIT

compose exec -T postgres pg_dump -U formula --no-owner --no-privileges formula |
  gzip > "$DB_FILE.part"
gzip -t "$DB_FILE.part"
mv "$DB_FILE.part" "$DB_FILE"

compose run --rm --no-deps -T --entrypoint tar api -czf - -C /app/storage --exclude=./.tmp . \
  > "$FILES_FILE.part"
gzip -t "$FILES_FILE.part"
mv "$FILES_FILE.part" "$FILES_FILE"

find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'db-*.sql.gz' -o -name 'uploads-*.tar.gz' \) \
  -mtime "+$KEEP_DAYS" -delete

echo "Backup done:"
ls -lh "$DB_FILE" "$FILES_FILE"

if [ "$(env_value STORAGE_DRIVER)" = "s3" ] || [ "$(env_value STORAGE_DRIVER)" = "adm" ]; then
  warn "STORAGE_DRIVER is remote: files in object storage are NOT in this backup. Copy remote storage separately."
fi
