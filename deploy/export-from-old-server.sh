#!/usr/bin/env bash
# Запускати на СТАРОМУ (PM2) сервері, у теці проєкту: пакує базу й завантажені файли
# у форматі, який читає deploy/restore.sh на новому Docker-сервері. Нічого не змінює.
#
#   bash deploy/export-from-old-server.sh
#   DATABASE_URL=postgresql://... STORAGE_DIR=/path/to/storage OUT_DIR=/tmp/export bash deploy/export-from-old-server.sh
#
# Для точної копії спершу зупини старий api (pm2 stop all), щоб під час експорту нічого не змінювалось.
set -euo pipefail

cd "$(dirname "$0")/.."

API_ENV=apps/api/.env
env_value() {
  [ -f "$API_ENV" ] || return 0
  sed -n "s/^$1=//p" "$API_ENV" | tail -n 1 | tr -d '\r' |
    sed -e 's/[[:space:]]*$//' -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'$/\1/"
}
fail() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

DATABASE_URL="${DATABASE_URL:-$(env_value DATABASE_URL)}"
[ -n "$DATABASE_URL" ] || fail "DATABASE_URL not found in $API_ENV; pass it as a variable"
command -v pg_dump > /dev/null || fail "pg_dump is not installed (apt install postgresql-client)"

# Відносний STORAGE_DIR рахується від apps/api, де працює api.
STORAGE_DIR="${STORAGE_DIR:-$(env_value STORAGE_DIR)}"
STORAGE_DIR="${STORAGE_DIR:-./storage}"
case "$STORAGE_DIR" in
  /*) ;;
  *) STORAGE_DIR="apps/api/${STORAGE_DIR#./}" ;;
esac
[ -d "$STORAGE_DIR" ] ||
  fail "uploads folder not found: $STORAGE_DIR (check how PM2 starts the api and pass STORAGE_DIR=...)"

OUT_DIR="${OUT_DIR:-./backups}"
STAMP="$(date +%F_%H%M%S)"
umask 077
mkdir -p "$OUT_DIR"
OUT_ABS="$(cd "$OUT_DIR" && pwd)"

if command -v psql > /dev/null; then
  echo "PostgreSQL server version: $(psql "$DATABASE_URL" -Atc 'SHOW server_version')"
  echo "  -> on the new server POSTGRES_VERSION must be the same or newer (16 or 17)"
fi

pg_dump --no-owner --no-privileges "$DATABASE_URL" | gzip > "$OUT_ABS/db-$STAMP.sql.gz"
gzip -t "$OUT_ABS/db-$STAMP.sql.gz"

echo "Uploads: $STORAGE_DIR ($(du -sh "$STORAGE_DIR" | cut -f1), $(find "$STORAGE_DIR" -type f -not -path '*/.tmp/*' | wc -l) files)"
tar -czf "$OUT_ABS/uploads-$STAMP.tar.gz" -C "$STORAGE_DIR" --exclude=./.tmp .

echo
ls -lh "$OUT_ABS/db-$STAMP.sql.gz" "$OUT_ABS/uploads-$STAMP.tar.gz"
echo
echo "Copy both files to the new server (folder /opt/formula/backups), then there:"
echo "  bash deploy/restore.sh backups/db-$STAMP.sql.gz backups/uploads-$STAMP.tar.gz"
