#!/usr/bin/env bash
# Восстановление: bash restore.sh <stage|prod> <файл.sql.gz>
set -euo pipefail
ENV="${1:?stage|prod}"; FILE="${2:?файл бэкапа}"
cd "$(dirname "$0")/.."
set -a; . "env/$ENV.env"; set +a
read -r -p "Перезаписать БД $ENV из $FILE? (yes/no) " OK
[ "$OK" = yes ] || exit 1
gunzip -c "$FILE" | docker compose -f compose.prod.yaml --env-file "env/$ENV.env" exec -T db \
  psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1
echo "Восстановлено из $FILE"
