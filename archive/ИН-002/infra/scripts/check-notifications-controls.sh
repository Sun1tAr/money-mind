#!/usr/bin/env bash
# Проверка обязательной рантайм-зависимости и разрешений Android ИН-002.
#
# Назначение: сделать проверяемыми на сборке требования среды ИН-002
# (docs/arch/ИН-002/runtime.md §1, §3; docs/arch/ИН-002/H4b.md §7, F5):
#   - зависимость @capacitor/local-notifications ^6.x объявлена в package.json
#     (единственная новая рантайм-зависимость — планировщик локальных уведомлений);
#   - в android/app/src/main/AndroidManifest.xml запрошены разрешения:
#       android.permission.POST_NOTIFICATIONS       показ уведомлений, Android 13+ (ТР-017);
#       android.permission.SCHEDULE_EXACT_ALARM     точное срабатывание <= 60 с, Android 12+ (ТР-018);
#       android.permission.USE_EXACT_ALARM          приложения-напоминания вне Play, Android 13+ (ТР-018);
#       android.permission.RECEIVE_BOOT_COMPLETED   перепланирование после загрузки устройства (ТР-001).
#
# Скрипт идемпотентен, только читает файлы, не меняет репозиторий.
# Использование (из корня репозитория или откуда угодно):
#   bash infra/scripts/check-notifications-controls.sh
# Код возврата: 0 — зависимость и разрешения на месте; 1 — что-то отсутствует.
set -euo pipefail

# Корень репозитория — относительно расположения самого скрипта (infra/scripts/../..).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

PACKAGE_JSON="$ROOT/package.json"
MANIFEST="$ROOT/android/app/src/main/AndroidManifest.xml"

fail=0

echo "== Контроли ИН-002: зависимость уведомлений и разрешения Android =="

# --- Зависимость плагина локальных уведомлений --------------------------------
if [ ! -f "$PACKAGE_JSON" ]; then
  echo "FAIL: не найден package.json: $PACKAGE_JSON"
  exit 1
fi
if grep -q '"@capacitor/local-notifications"' "$PACKAGE_JSON"; then
  echo "OK   зависимость: package.json объявляет @capacitor/local-notifications"
else
  echo "FAIL зависимость: в package.json нет @capacitor/local-notifications ^6.x"
  echo "     (единственная новая рантайм-зависимость ИН-002; см. docs/arch/ИН-002/runtime.md §1)"
  fail=1
fi

# --- Разрешения Android -------------------------------------------------------
if [ ! -f "$MANIFEST" ]; then
  echo "FAIL: не найден AndroidManifest.xml: $MANIFEST"
  exit 1
fi

require_permission() { # <permission> <назначение>
  local perm="$1" why="$2"
  if grep -q "android.permission.$perm" "$MANIFEST"; then
    echo "OK   разрешение: $perm — $why"
  else
    echo "FAIL разрешение: в AndroidManifest.xml нет android.permission.$perm ($why)"
    fail=1
  fi
}

require_permission POST_NOTIFICATIONS     "показ уведомлений, Android 13+ (ТР-017)"
require_permission SCHEDULE_EXACT_ALARM   "точное срабатывание <= 60 с, Android 12+ (ТР-018)"
require_permission USE_EXACT_ALARM        "приложения-напоминания вне Play, Android 13+ (ТР-018)"
require_permission RECEIVE_BOOT_COMPLETED "перепланирование после загрузки устройства (ТР-001)"

echo "-----------------------------------------------"
if [ "$fail" -ne 0 ]; then
  echo "ИТОГ: контроли ИН-002 НАРУШЕНЫ — сборка остановлена."
  exit 1
fi
echo "ИТОГ: зависимость и разрешения ИН-002 на месте."
