#!/usr/bin/env bash
# Деплой релиза money-mind на хост раздачи APK.
# Запускает заказчик на сервере из каталога infra: bash scripts/deploy.sh <stage|prod> <путь-к-app-release.apk>
# Идемпотентно: повторный запуск с тем же APK даёт тот же результат. Откат — при провале healthcheck.
set -euo pipefail

ENV="${1:?укажите окружение: stage или prod}"
APK="${2:?укажите путь к файлу app-release.apk}"
cd "$(dirname "$0")/.."

ENV_FILE="env/$ENV.env"
[ -f "$ENV_FILE" ] || { echo "Нет файла окружения $ENV_FILE (скопируйте из $ENV_FILE.example)"; exit 1; }
[ -f "$APK" ] || { echo "Нет файла APK: $APK"; exit 1; }

DC=(docker compose -f compose.prod.yaml --env-file "$ENV_FILE")
mkdir -p release

# 1. Бэкап текущего релиза (перед изменением).
bash scripts/backup.sh "$ENV" || echo "Предупреждение: бэкап не создан, продолжаю"

# 2. Точка отката.
if [ -f release/app-release.apk ]; then
  cp -f release/app-release.apk release/app-release.prev.apk
fi

# 3. Разложить новый артефакт и посчитать контрольную сумму.
cp -f "$APK" release/app-release.apk
SUM="$(sha256sum release/app-release.apk | awk '{print $1}')"
printf '%s\n' "$SUM" > release/app-release.sha256
VERSION="$(printf '%s' "$SUM" | cut -c1-12)"

# 4. Зафиксировать версию в env-файле (для трассировки).
if grep -q '^APK_VERSION=' "$ENV_FILE"; then
  sed -i "s/^APK_VERSION=.*/APK_VERSION=$VERSION/" "$ENV_FILE"
else
  printf 'APK_VERSION=%s\n' "$VERSION" >> "$ENV_FILE"
fi

# 5. Запуск.
"${DC[@]}" up -d --remove-orphans

# 6. Ожидание готовности (healthcheck сервиса app).
for _ in $(seq 1 30); do
  if [ "$("${DC[@]}" ps --format '{{.Health}}' app 2>/dev/null)" = "healthy" ]; then
    echo "OK: релиз $VERSION, sha256 $SUM"
    exit 0
  fi
  sleep 5
done

# 7. Откат при провале healthcheck.
echo "Healthcheck не прошёл — откат на предыдущий релиз"
if [ -f release/app-release.prev.apk ]; then
  mv -f release/app-release.prev.apk release/app-release.apk
  sha256sum release/app-release.apk | awk '{print $1}' > release/app-release.sha256
  "${DC[@]}" up -d
fi
exit 1
