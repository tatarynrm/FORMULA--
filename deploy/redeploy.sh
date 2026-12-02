#!/usr/bin/env bash
# Перебудовує весь монорепо (shared -> api -> web) і разом перезапускає всі процеси PM2.
#
#   ./deploy/redeploy.sh                 збірка + pm2 restart all
#   ./deploy/redeploy.sh --pull          спершу git pull
#   ./deploy/redeploy.sh --install       спершу npm ci (після змін залежностей)
#   ./deploy/redeploy.sh --migrate       застосувати SQL-міграції після збірки, перед перезапуском
#   ./deploy/redeploy.sh -p -i -m        усе вище, у правильному порядку
#   ./deploy/redeploy.sh --dry-run       показати кроки й нічого не змінювати
#
# Також доступний як `npm run redeploy -- --pull`.
#
# Якщо будь-який крок падає, нічого не перезапускається: сайт, що працює, і далі віддає попередню версію.
# Змінні NEXT_PUBLIC_* вшиваються в web-бандл під час збірки, тож вони мають бути присутні
# (apps/web/.env.production або експортовані в shell), коли скрипт запускається.
# На сервері з 2 ГБ під час збірки Next.js може не вистачити пам'яті; додай swap або запускай з
# NODE_OPTIONS=--max-old-space-size=1536 ./deploy/redeploy.sh.

set -euo pipefail

PULL=0
INSTALL=0
MIGRATE=0
DRY_RUN=0

usage() {
  sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'
}

for arg in "$@"; do
  case "$arg" in
    -p | --pull) PULL=1 ;;
    -i | --install) INSTALL=1 ;;
    -m | --migrate) MIGRATE=1 ;;
    -n | --dry-run) DRY_RUN=1 ;;
    -h | --help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [ -t 1 ]; then
  BOLD=$'\033[1m'
  GREEN=$'\033[32m'
  YELLOW=$'\033[33m'
  RED=$'\033[31m'
  RESET=$'\033[0m'
else
  BOLD='' GREEN='' YELLOW='' RED='' RESET=''
fi

step() { printf '\n%s==> %s%s\n' "$BOLD" "$1" "$RESET"; }
note() { printf '%s%s%s\n' "$YELLOW" "$1" "$RESET"; }
fail() {
  printf '%sError: %s%s\n' "$RED" "$1" "$RESET" >&2
  exit 1
}

# Спершу друкує команду; у режимі dry-run це все, що він робить.
run() {
  printf '%s$ %s%s\n' "$YELLOW" "$*" "$RESET"
  if [ "$DRY_RUN" -eq 0 ]; then
    "$@"
  fi
}

# Скрипт лежить у <repo>/deploy, усе нижче запускається з кореня репозиторію.
cd "$(dirname "${BASH_SOURCE[0]}")/.."

command -v node > /dev/null || fail "node is not installed"
command -v npm > /dev/null || fail "npm is not installed"
if [ "$DRY_RUN" -eq 0 ]; then
  command -v pm2 > /dev/null || fail "pm2 is not installed (npm install -g pm2)"
fi

[ -f package.json ] || fail "package.json not found; run this script from a Formula checkout"

[ "$DRY_RUN" -eq 1 ] && note "Dry run: nothing is executed."
SECONDS=0
printf 'Node %s, npm %s\n' "$(node -v)" "$(npm -v)"

if [ "$PULL" -eq 1 ]; then
  step "Pulling the latest code"
  run git pull --ff-only
fi

if [ "$INSTALL" -eq 1 ]; then
  step "Installing dependencies"
  # HUSKY=0: git-хуки для розробників, сервер не має їх ставити.
  HUSKY=0 run npm ci
fi

step "Building shared, api and web"
# `turbo run build` розставляє задачі по порядку: спершу packages/shared, потім api і web.
run npm run build

if [ "$MIGRATE" -eq 1 ]; then
  step "Applying SQL migrations"
  run npm run db:migrate
fi

step "Restarting PM2 processes"
if [ "$DRY_RUN" -eq 0 ]; then
  # Захоплюється заздалегідь: якби `grep -q` рано закрив pipe, спрацював би `pipefail`.
  processes="$(pm2 jlist 2> /dev/null || true)"
  case "$processes" in
    *'"name"'*) ;;
    *) fail "PM2 has no processes yet; start them first: pm2 start ecosystem.config.js && pm2 save" ;;
  esac
fi
run pm2 restart all --update-env
run pm2 status

printf '\n%sDone in %ss.%s\n' "$GREEN" "$SECONDS" "$RESET"
