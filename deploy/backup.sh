#!/usr/bin/env bash
# Backs up the database AND the uploaded files (without the files the database points at nothing).
#
#   bash deploy/backup.sh
#   BACKUP_DIR=/opt/backups KEEP_DAYS=30 bash deploy/backup.sh
#
# Cron, every night at 03:00 (crontab -e):
#   0 3 * * * cd /opt/formula && bash deploy/backup.sh >> /var/log/formula-backup.log 2>&1
#
# Copies on the same server do not survive a lost server: also send them somewhere else.
set -euo pipefail
# shellcheck source=deploy/lib.sh
. "$(dirname "$0")/lib.sh"

require_env_file

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%F_%H%M%S)"

# Backups hold personal data: readable by the owner only.
umask 077
mkdir -p "$BACKUP_DIR"

DB_FILE="$BACKUP_DIR/db-$STAMP.sql.gz"
FILES_FILE="$BACKUP_DIR/uploads-$STAMP.tar.gz"
# A half written archive must never look like a good backup.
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

if [ "$(env_value STORAGE_DRIVER)" = "s3" ]; then
  warn "STORAGE_DRIVER=s3: the files in the bucket are NOT in this backup. Copy the bucket separately (DEPLOY.html, \"Файлове сховище\")."
fi
