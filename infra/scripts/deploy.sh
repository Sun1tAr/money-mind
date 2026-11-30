#!/usr/bin/env bash
# Деплой: bash deploy.sh <stage|prod> <tag>. Выполняет заказчик на сервере в /srv/app/infra.
set -euo pipefail
ENV="${1:?stage|prod}"; TAG="${2:?tag}"
cd "$(dirname "$0")/.."
ENV_FILE="env/$ENV.env"
[ -f "$ENV_FILE" ] || { echo "Нет $ENV_FILE"; exit 1; }
PREV_TAG="$(grep '^APP_TAG=' "$ENV_FILE" | cut -d= -f2)"
DC=(docker compose -f compose.prod.yaml --env-file "$ENV_FILE")

bash scripts/backup.sh "$ENV"
sed -i "s/^APP_TAG=.*/APP_TAG=$TAG/" "$ENV_FILE"
"${DC[@]}" pull
"${DC[@]}" up -d

for _ in $(seq 1 30); do
  [ "$("${DC[@]}" ps --format '{{.Health}}' app)" = healthy ] && { echo "OK: $TAG"; exit 0; }
  sleep 5
done

echo "Healthcheck не прошёл — откат на $PREV_TAG"
sed -i "s/^APP_TAG=.*/APP_TAG=$PREV_TAG/" "$ENV_FILE"
"${DC[@]}" up -d
exit 1
