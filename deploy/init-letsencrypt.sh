#!/usr/bin/env bash
# Одноразове створення першого сертифіката для docker-compose.prod.yml.
# nginx не може стартувати з TLS, поки сертифіката немає, а certbot потребує nginx, щоб відповісти на
# виклик HTTP-01. Тож: тимчасовий сертифікат -> старт nginx -> запит справжнього -> reload.
# Один сертифікат покриває DOMAIN, API_DOMAIN і WWW_DOMAIN; усі вони вже мають вказувати сюди.
#
#   bash deploy/init-letsencrypt.sh                 справжній сертифікат
#   STAGING=1 bash deploy/init-letsencrypt.sh       репетиція на staging CA (без rate limit)
#   SELF_SIGNED=1 bash deploy/init-letsencrypt.sh   лише самопідписаний, щоб перевірити до того, як DNS вказує сюди
#   FORCE=1 ...                                     замінити справжній сертифікат, що вже є
set -euo pipefail
# shellcheck source=deploy/lib.sh
. "$(dirname "$0")/lib.sh"

check_env

DOMAIN="$(env_value DOMAIN)"
EMAIL="$(env_value LETSENCRYPT_EMAIL)"
LIVE="/etc/letsencrypt/live/${DOMAIN}"
RENEWAL="/etc/letsencrypt/renewal/${DOMAIN}.conf"

mkdir -p deploy/certbot/conf deploy/certbot/www

if certbot_sh "test -f $RENEWAL && ! grep -q acme-staging $RENEWAL"; then
  [ "${FORCE:-0}" = "1" ] || fail "a real certificate for $DOMAIN already exists (FORCE=1 replaces it)"
fi

self_signed() {
  local san=""
  for name in $(domain_list); do san="${san:+$san,}DNS:$name"; done
  certbot_sh "rm -rf $LIVE /etc/letsencrypt/archive/$DOMAIN $RENEWAL &&
    mkdir -p $LIVE &&
    openssl req -x509 -nodes -newkey rsa:2048 -days $1 -subj /CN=$DOMAIN -addext subjectAltName=$san \
      -keyout $LIVE/privkey.pem -out $LIVE/fullchain.pem 2>/dev/null"
}

if [ "${SELF_SIGNED:-0}" = "1" ]; then
  log "Creating a self-signed certificate (browsers will warn about it)"
  self_signed 90
  echo "Done. Start the stack:  bash deploy/deploy.sh"
  echo "When DNS points to this server, run:  bash deploy/init-letsencrypt.sh"
  exit 0
fi

[ -n "$EMAIL" ] || fail "LETSENCRYPT_EMAIL is empty"
case "$EMAIL" in *@example.com) fail "LETSENCRYPT_EMAIL still has the example value" ;; esac

log "Creating a temporary certificate"
self_signed 1

log "Starting nginx"
compose up -d --no-deps --force-recreate nginx
sleep 5
[ -n "$(compose ps -q --status running nginx)" ] || fail "nginx did not start: check 'logs nginx'"

log "Removing the temporary certificate"
certbot_sh "rm -rf $LIVE /etc/letsencrypt/archive/$DOMAIN $RENEWAL"

args=()
for name in $(domain_list); do args+=(-d "$name"); done
if [ "${STAGING:-0}" = "1" ]; then args+=(--staging); fi

log "Requesting the certificate for: $(domain_list | tr '\n' ' ')"
if ! compose run --rm --no-deps -T --entrypoint certbot certbot certonly \
  --webroot -w /var/www/certbot --cert-name "$DOMAIN" "${args[@]}" \
  --email "$EMAIL" --agree-tos --no-eff-email --non-interactive; then
  # Без жодного сертифіката nginx не зміг би знову стартувати.
  self_signed 1
  fail "Let's Encrypt refused. Check that every domain above points to this server and port 80 is open."
fi

log "Reloading nginx"
compose exec -T nginx nginx -s reload

echo "Done. Start (or update) the stack:  bash deploy/deploy.sh"
