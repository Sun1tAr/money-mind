#!/usr/bin/env bash
# Бэкап релиза money-mind: bash scripts/backup.sh <stage|prod>
# Сохраняет каталог release/ (APK, контрольная сумма, страница) в архив с ротацией по числу копий.
set -euo pipefail

ENV="${1:?укажите окружение: stage или prod}"
cd "$(dirname "$0")/.."

# Переменные окружения (BACKUP_DIR, BACKUP_KEEP) — из env-файла.
set -a; . "env/$ENV.env"; set +a
DIR="${BACKUP_DIR:-/srv/backups}"
KEEP="${BACKUP_KEEP:-10}"

[ -d release ] || { echo "Нет каталога release/ — нечего сохранять"; exit 1; }
mkdir -p "$DIR"

FILE="$DIR/moneymind-$ENV-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
tar -czf "$FILE" -C . release

# Ротация: оставить последние $KEEP архивов этого окружения.
ls -1t "$DIR"/moneymind-"$ENV"-*.tar.gz 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f

echo "Бэкап: $FILE"
