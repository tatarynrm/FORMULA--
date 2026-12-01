#!/usr/bin/env bash
# Builds and (re)starts the Docker production stack. Safe to run again and again.
#
#   bash deploy/deploy.sh                build, migrate, restart, check
#   bash deploy/deploy.sh --pull         git pull first
#   bash deploy/deploy.sh --no-backup    skip the backup that is made before the migrations
#
# If the build or a migration fails, the running site is left as it was.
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

# nginx reads its template only when the container starts.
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
