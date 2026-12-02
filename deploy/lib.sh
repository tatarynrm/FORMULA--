# Спільне для скриптів Docker-деплою. Підключай через source, не запускай:  . "$(dirname "$0")/lib.sh"
# shellcheck shell=bash

cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

ENV_FILE="${ENV_FILE:-.env.production}"

log() { printf '\n==> %s\n' "$*"; }
warn() { printf 'WARNING: %s\n' "$*" >&2; }
fail() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

compose() {
  docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" "$@"
}

# Читає одне значення з env-файлу. Файл НЕ підключається через source: це не shell-скрипт
# (наприклад, `MAIL_FROM=Formula <noreply@...>` для bash було б синтаксичною помилкою).
env_value() {
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1 | tr -d '\r' |
    sed -e 's/[[:space:]]*$//' -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'$/\1/"
}

require_env_file() {
  command -v docker > /dev/null || fail "docker is not installed"
  docker compose version > /dev/null 2>&1 || fail "the docker compose plugin is not installed"
  [ -f "$ENV_FILE" ] || fail "$ENV_FILE is missing: cp .env.production.example $ENV_FILE and fill it in"
}

# Зупиняється на помилках, які інакше проявилися б лише на живому сайті.
check_env() {
  require_env_file

  local name value domain api_domain cookie_domain
  domain="$(env_value DOMAIN)"
  api_domain="$(env_value API_DOMAIN)"
  cookie_domain="$(env_value COOKIE_DOMAIN)"
  cookie_domain="${cookie_domain#.}"

  [ -n "$domain" ] || fail "DOMAIN is empty"
  for name in DOMAIN API_DOMAIN WWW_DOMAIN COOKIE_DOMAIN; do
    case "$(env_value "$name")" in
      */* | *:* | *' '*) fail "$name must be a bare host name (no https://, port, path or spaces)" ;;
      *example.com) fail "$name still has the example value" ;;
    esac
  done

  for name in POSTGRES_PASSWORD JWT_ACCESS_SECRET JWT_REFRESH_SECRET; do
    value="$(env_value "$name")"
    [ -n "$value" ] || fail "$name is empty"
    case "$value" in change-me*) fail "$name still has the example value" ;; esac
  done
  [[ "$(env_value POSTGRES_PASSWORD)" =~ ^[A-Za-z0-9._~-]+$ ]] ||
    fail "POSTGRES_PASSWORD may only contain letters, digits and . _ ~ - (use: openssl rand -hex 32)"
  for name in JWT_ACCESS_SECRET JWT_REFRESH_SECRET; do
    value="$(env_value "$name")"
    [ "${#value}" -ge 32 ] || fail "$name must be at least 32 characters (openssl rand -hex 48)"
  done
  [ "$(env_value JWT_ACCESS_SECRET)" != "$(env_value JWT_REFRESH_SECRET)" ] ||
    fail "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different"

  if [ -n "$api_domain" ] && [ "$api_domain" != "$domain" ]; then
    [ -n "$cookie_domain" ] ||
      fail "API_DOMAIN differs from DOMAIN, so COOKIE_DOMAIN is required (for example the DOMAIN itself)"
    for value in "$domain" "$api_domain"; do
      [[ "$value" == "$cookie_domain" || "$value" == *".$cookie_domain" ]] ||
        fail "$value is not inside COOKIE_DOMAIN=$cookie_domain: browsers would drop the session cookies"
    done
  fi

  case "$(env_value STORAGE_DRIVER)" in
    adm)
      for name in ADM_STORAGE_HOST ADM_STORAGE_USER ADM_STORAGE_PASSWORD; do
        [ -n "$(env_value "$name")" ] || fail "$name is required with STORAGE_DRIVER=adm"
      done
      ;;
    s3)
      for name in S3_BUCKET S3_ACCESS_KEY_ID S3_SECRET_ACCESS_KEY; do
        [ -n "$(env_value "$name")" ] || fail "$name is required with STORAGE_DRIVER=s3"
      done
      case "$(env_value S3_ENDPOINT)" in
        '' | https://* | http://*) ;;
        *) fail "S3_ENDPOINT must start with https://" ;;
      esac
      ;;
    *) fail "STORAGE_DRIVER must be adm or s3 for production (local storage is disabled)" ;;
  esac

  if [ -n "$(env_value TELEGRAM_BOT_TOKEN)" ] && [ "$(env_value TELEGRAM_MODE)" != "polling" ]; then
    value="$(env_value TELEGRAM_WEBHOOK_SECRET)"
    [ "${#value}" -ge 16 ] || fail "TELEGRAM_WEBHOOK_SECRET must be 16+ characters in webhook mode"
  fi

  if { [ -n "$(env_value GOOGLE_CLIENT_ID)" ] && [ -z "$(env_value GOOGLE_CLIENT_SECRET)" ]; } ||
    { [ -z "$(env_value GOOGLE_CLIENT_ID)" ] && [ -n "$(env_value GOOGLE_CLIENT_SECRET)" ]; }; then
    fail "set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither"
  fi
}

# Кожне публічне ім'я хоста один раз, по одному в рядку.
domain_list() {
  printf '%s\n' "$(env_value DOMAIN)" "$(env_value API_DOMAIN)" "$(env_value WWW_DOMAIN)" |
    awk 'NF && !seen[$0]++'
}

# Виконує shell-фрагмент зі змонтованим томом сертифікатів (його файли на хості належать root).
certbot_sh() {
  compose run --rm --no-deps -T --entrypoint sh certbot -c "$1"
}

service_health() {
  local id
  id="$(compose ps -q "$1" 2> /dev/null)"
  [ -n "$id" ] || return 1
  docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id"
}

wait_healthy() {
  local service="$1" attempts="${2:-60}" i
  for ((i = 0; i < attempts; i++)); do
    [ "$(service_health "$service")" = "healthy" ] && return 0
    sleep 3
  done
  return 1
}
