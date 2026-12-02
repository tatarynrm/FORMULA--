#!/usr/bin/env bash
# Збирає і (пере)запускає Docker production stack. Можна запускати скільки завгодно разів.
#
#   bash deploy/deploy.sh                збірка, міграції, перезапуск, перевірка
#   bash deploy/deploy.sh --pull         спершу git pull
#   bash deploy/deploy.sh --no-backup    без бекапу, який робиться перед міграціями
#
# Якщо збірка або міграція впаде, сайт, що працює, лишається як був.
set -euo pipefail
# shellcheck source=deploy/lib.sh
. "$(dirname "$0")/lib.sh"

PULL=0
BACKUP=1
for arg in "$@"; do
  case "$arg" in
    --pull) PULL=1 ;;
    --no-backup) BACKUP=0 ;;
    -h | --help)
      sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *) fail "unknown option: $arg" ;;
  esac
done

check_env
DOMAIN="$(env_value DOMAIN)"

# Public-site photos/videos are stored as files in ./uploads on the host.
mkdir -p uploads
if [ "$(id -u)" = "0" ]; then
  chown 1000:1000 uploads
fi

certbot_sh "test -f /etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ||
  fail "no certificate yet: run bash deploy/init-letsencrypt.sh first"

if [ "$PULL" = "1" ]; then
  log "git pull"
  git pull --ff-only
fi

log "Building images"
compose build api web

if [ "$BACKUP" = "1" ] && [ "$(service_health postgres || true)" = "healthy" ]; then
  log "Backup before the migrations"
  bash deploy/backup.sh
fi

log "Database migrations"
compose run --rm migrate

log "Starting the services"
compose up -d --remove-orphans

for service in api web; do
  wait_healthy "$service" || {
    compose logs --tail 60 "$service"
    fail "$service did not become healthy"
  }
  echo "$service is healthy"
done

# nginx читає свій шаблон лише на старті контейнера.
compose up -d --no-deps --force-recreate nginx
sleep 3
compose exec -T nginx nginx -t -q || {
  compose logs --tail 60 nginx
  fail "nginx has a configuration problem"
}

log "Removing old images"
docker image prune -f --filter label=com.formula.image=true > /dev/null

log "Status"
compose ps
echo
echo "Deployed. Open https://${DOMAIN}"
