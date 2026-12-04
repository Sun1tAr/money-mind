#!/usr/bin/env bash
# Пост-проверка артефакта ИН-006 и ИН-002: нативный мост ExternalNavigation, плагин @capacitor/app
# и плагин локальных уведомлений @capacitor/local-notifications (ИН-002) должны реально попасть в
# сборку. Падаем, если в Android-ассеты или собранный APK попал устаревший web-бандл или не
# зарегистрирован плагин (первопричина ДФ-002/003/004 — docs/arch/ИН-006/mobile-bridge-diagnostics.md §5).
# Скрипт только читает файлы.
#
# Использование:
#   bash infra/scripts/check-apk-assets.sh                 # проверить синхронизированные ассеты (после cap sync)
#   bash infra/scripts/check-apk-assets.sh <path-to.apk>   # дополнительно проверить содержимое собранного APK
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ASSETS_DIR="$ROOT/android/app/src/main/assets"
BUNDLE="$ASSETS_DIR/public/app.bundle.js"
PLUGINS="$ASSETS_DIR/capacitor.plugins.json"
SETTINGS="$ROOT/android/capacitor.settings.gradle"

fail() {
  echo "ОШИБКА (ИН-006): $*" >&2
  exit 1
}

check_marker() { # <file> <marker> <описание>
  local file="$1" marker="$2" what="$3"
  [ -f "$file" ] || fail "$file не найден ($what)"
  grep -q -- "$marker" "$file" || fail "$file не содержит '$marker' ($what)"
  echo "ok: $what"
}

# 1. Web-бандл в синхронизированных ассетах содержит код моста ИН-006.
check_marker "$BUNDLE" "ExternalNavigation" "app.bundle.js содержит ExternalNavigation"
check_marker "$BUNDLE" "openBank" "app.bundle.js содержит openBank (вызов моста)"

# 2. Плагин @capacitor/app подключён (backButton/exitApp, ТР-004..ТР-007).
check_marker "$PLUGINS" "@capacitor/app" "capacitor.plugins.json содержит @capacitor/app"
check_marker "$SETTINGS" "capacitor-app" "capacitor.settings.gradle содержит :capacitor-app"

# 2b. Плагин локальных уведомлений ИН-002 подключён (@capacitor/local-notifications, ТР-001/ТР-018).
check_marker "$PLUGINS" "@capacitor/local-notifications" "capacitor.plugins.json содержит @capacitor/local-notifications"
check_marker "$SETTINGS" "capacitor-local-notifications" "capacitor.settings.gradle содержит :capacitor-local-notifications"

# 3. Необязательно — содержимое собранного APK (аргумент-путь).
if [ "$#" -ge 1 ] && [ -n "${1:-}" ]; then
  APK="$1"
  [ -f "$APK" ] || fail "APK не найден: $APK"
  command -v unzip >/dev/null 2>&1 || fail "утилита unzip недоступна для проверки APK"
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  unzip -o -q "$APK" "assets/public/app.bundle.js" "assets/capacitor.plugins.json" -d "$TMP" \
    || fail "в APK нет assets/public/app.bundle.js или assets/capacitor.plugins.json"
  grep -q -- "ExternalNavigation" "$TMP/assets/public/app.bundle.js" \
    || fail "APK: app.bundle.js не содержит ExternalNavigation (устаревшие ассеты в сборке)"
  grep -q -- "@capacitor/app" "$TMP/assets/capacitor.plugins.json" \
    || fail "APK: capacitor.plugins.json не содержит @capacitor/app"
  grep -q -- "@capacitor/local-notifications" "$TMP/assets/capacitor.plugins.json" \
    || fail "APK: capacitor.plugins.json не содержит @capacitor/local-notifications (APK без плагина уведомлений)"
  echo "ok: APK содержит код ИН-006/ИН-002 ($APK)"
fi

echo "Проверка артефакта ИН-006/ИН-002 пройдена."
