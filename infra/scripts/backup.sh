#!/usr/bin/env bash
# Бэкап БД: bash backup.sh <stage|prod>
set -euo pipefail
ENV="${1:?stage|prod}"
cd "$(dirname "$0")/.."
set -a; . "env/$ENV.env"; set +a
mkdir -p "$BACKUP_DIR"
FILE="$BACKUP_DIR/$ENV-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
docker compose -f compose.prod.yaml --env-file "env/$ENV.env" exec -T db \
  pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$FILE"
find "$BACKUP_DIR" -name "$ENV-*.sql.gz" -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
echo "Бэкап: $FILE"
