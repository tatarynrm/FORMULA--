#!/usr/bin/env bash
# ЗАМІНЯЄ базу (і, якщо передано, завантажені файли) бекапом. Використовується і для відновлення,
# і для переносу даних з іншого сервера (див. deploy/export-from-old-server.sh).
#
#   bash deploy/restore.sh backups/db-....sql.gz backups/uploads-....tar.gz
#   bash deploy/restore.sh backups/db-....sql.gz            (файли лишаються як є)
#
# Спершу робиться бекап поточних даних. SKIP_BACKUP=1 це пропускає, YES=1 пропускає запитання.
set -euo pipefail

# lib.sh переходить у теку проєкту, тож спершу зроби шляхи в аргументах-файлах абсолютними.
absolute() {
  if [ -f "$1" ]; then echo "$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; else echo "$1"; fi
}
DB_FILE="$(absolute "${1:-}")"
FILES_FILE=""
[ -z "${2:-}" ] || FILES_FILE="$(absolute "$2")"

# shellcheck source=deploy/lib.sh
. "$(dirname "$0")/lib.sh"

[ "$#" -ge 1 ] && [ "$#" -le 2 ] || fail "usage: bash deploy/restore.sh <db.sql.gz> [uploads.tar.gz]"

check_env
DOMAIN="$(env_value DOMAIN)"

[ -f "$DB_FILE" ] || fail "no such file: $DB_FILE"
gzip -t "$DB_FILE" || fail "$DB_FILE is damaged"
if [ -n "$FILES_FILE" ]; then
  [ -f "$FILES_FILE" ] || fail "no such file: $FILES_FILE"
  gzip -t "$FILES_FILE" || fail "$FILES_FILE is damaged"
fi

if [ "${YES:-0}" != "1" ]; then
  echo "This REPLACES all data of $DOMAIN with:"
  echo "  database: $DB_FILE"
  [ -z "$FILES_FILE" ] || echo "  files:    $FILES_FILE"
  read -r -p "Type the domain to continue: " answer
  [ "$answer" = "$DOMAIN" ] || fail "cancelled"
fi

log "Starting the database"
compose up -d postgres
wait_healthy postgres || fail "postgres did not become healthy"

if [ "${SKIP_BACKUP:-0}" != "1" ]; then
  log "Backup of the current data"
  bash deploy/backup.sh
fi

log "Stopping the site"
compose stop api web

log "Restoring the database"
psql_admin() { compose exec -T postgres psql -U formula -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
psql_admin -c 'DROP DATABASE IF EXISTS formula WITH (FORCE)'
psql_admin -c 'CREATE DATABASE formula OWNER formula'
gunzip -c "$DB_FILE" |
  compose exec -T postgres psql -U formula -d formula -v ON_ERROR_STOP=1 --single-transaction -q \
    > /dev/null

if [ -n "$FILES_FILE" ]; then
  log "Restoring the uploaded files"
  compose build api
  compose run --rm --no-deps -T --user root --entrypoint sh api -c \
    'find /app/storage -mindepth 1 ! -path /app/storage/uploads -delete && tar -xzf - -C /app/storage && chown -R node:node /app/storage' \
    < "$FILES_FILE"
fi

log "Migrations"
compose build api
compose run --rm migrate

log "Done. Start the site:  bash deploy/deploy.sh --no-backup"
