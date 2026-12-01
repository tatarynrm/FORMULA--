#!/bin/sh
# Entry point of the nginx container (docker-compose.prod.yml).
set -eu

# Every public name once, space separated: nginx warns about duplicates when DOMAIN = API_DOMAIN.
SERVER_NAMES="$(printf '%s\n' "$DOMAIN" "${API_DOMAIN:-$DOMAIN}" "${WWW_DOMAIN:-}" | awk 'NF && !seen[$0]++' | tr '\n' ' ' | sed 's/ $//')"
export SERVER_NAMES

# Certificates are renewed by the certbot container; a reload picks them up.
(while :; do
  sleep 6h
  nginx -s reload || true
done) &

# The image's entry point renders /etc/nginx/templates/*.template with envsubst, then starts nginx.
exec /docker-entrypoint.sh nginx -g 'daemon off;'
