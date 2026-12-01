#!/usr/bin/env bash
# One-time bootstrap of the first certificate for docker-compose.prod.yml.
# nginx cannot start with TLS before a certificate exists, and certbot needs nginx to answer the
# HTTP-01 challenge. So: temporary certificate -> start nginx -> request the real one -> reload.
# One certificate covers DOMAIN, API_DOMAIN and WWW_DOMAIN; all of them must already point here.
#
#   bash deploy/init-letsencrypt.sh                 the real certificate
#   STAGING=1 bash deploy/init-letsencrypt.sh       a rehearsal against the staging CA (no rate limits)
#   SELF_SIGNED=1 bash deploy/init-letsencrypt.sh   only a self-signed one, to test before DNS points here
#   FORCE=1 ...                                     replace a real certificate that already exists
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
  # Without any certificate nginx could not start again.
  self_signed 1
  fail "Let's Encrypt refused. Check that every domain above points to this server and port 80 is open."
fi

log "Reloading nginx"
compose exec -T nginx nginx -s reload

echo "Done. Start (or update) the stack:  bash deploy/deploy.sh"
