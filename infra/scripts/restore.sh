#!/usr/bin/env bash
# Восстановление релиза money-mind: bash scripts/restore.sh <stage|prod> <архив.tar.gz>
# Проверяет целостность APK по контрольной сумме и перезапускает сервис.
set -euo pipefail

ENV="${1:?укажите окружение: stage или prod}"
ARCHIVE="${2:?укажите путь к архиву бэкапа}"
cd "$(dirname "$0")/.."

[ -f "$ARCHIVE" ] || { echo "Нет файла архива: $ARCHIVE"; exit 1; }

read -r -p "Восстановить релиз $ENV из $ARCHIVE? Каталог release/ будет перезаписан (yes/no) " OK
[ "$OK" = "yes" ] || { echo "Отменено"; exit 1; }

DC=(docker compose -f compose.prod.yaml --env-file "env/$ENV.env")

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
tar -xzf "$ARCHIVE" -C "$TMP"
[ -d "$TMP/release" ] || { echo "Архив не содержит каталог release/"; exit 1; }

rm -rf release && mkdir -p release
cp -a "$TMP"/release/. release/

# Проверка целостности, если есть контрольная сумма.
if [ -f release/app-release.sha256 ] && [ -f release/app-release.apk ]; then
  WANT="$(cat release/app-release.sha256)"
  GOT="$(sha256sum release/app-release.apk | awk '{print $1}')"
  [ "$WANT" = "$GOT" ] || { echo "Проверка sha256 не прошла: ожидалось $WANT, получено $GOT"; exit 1; }
  echo "sha256 совпал: $GOT"
fi

"${DC[@]}" up -d
for _ in $(seq 1 30); do
  if [ "$("${DC[@]}" ps --format '{{.Health}}' app 2>/dev/null)" = "healthy" ]; then
    echo "Восстановлено из $ARCHIVE"
    exit 0
  fi
  sleep 5
done
echo "Healthcheck не прошёл после восстановления"; exit 1
