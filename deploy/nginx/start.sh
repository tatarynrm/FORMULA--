#!/bin/sh
# Точка входу контейнера nginx (docker-compose.prod.yml).
set -eu

# Кожне публічне ім'я один раз, через пробіл: nginx попереджає про дублікати, коли DOMAIN = API_DOMAIN.
SERVER_NAMES="$(printf '%s\n' "$DOMAIN" "${API_DOMAIN:-$DOMAIN}" "${WWW_DOMAIN:-}" | awk 'NF && !seen[$0]++' | tr '\n' ' ' | sed 's/ $//')"
export SERVER_NAMES

# Сертифікати оновлює контейнер certbot; reload їх підхоплює.
(while :; do
  sleep 6h
  nginx -s reload || true
done) &

# Entry point образу рендерить /etc/nginx/templates/*.template через envsubst, потім стартує nginx.
exec /docker-entrypoint.sh nginx -g 'daemon off;'
