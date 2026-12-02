#!/usr/bin/env bash
#
# Генерация launcher-ресурсов Android (mipmap) из утверждённого исходника иконки.
# ИН-003, ТР-002/КП-002: иконка приложения — производная от утверждённого заказчиком
# исходника `Brand/Icons/B⁴e Money Mind Icon.svg` (копия поставки — `infra/assets/app-icon.svg`).
#
# Запуск из корня репозитория money-mind:
#   bash infra/scripts/gen-launcher-icons.sh
#
# Переменные (все необязательны):
#   ICON_SVG       — путь к исходнику SVG (по умолчанию infra/assets/app-icon.svg)
#   APP_DIR        — каталог Android-проекта (по умолчанию <repo>/android)
#   ASSETS_VER     — версия @capacitor/assets (по умолчанию зафиксирована)
#   ICON_BACKGROUND— цвет подложки adaptive icon (по умолчанию тёмный край иконки)
#
# Скрипт идемпотентен: повторный запуск перезаписывает только сгенерированные
# launcher-ресурсы. Останавливается с ошибкой, если входы отсутствуют или
# конвертер недоступен.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# infra/scripts → корень проекта money-mind
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

ICON_SVG="${ICON_SVG:-${PROJECT_ROOT}/infra/assets/app-icon.svg}"
APP_DIR="${APP_DIR:-${PROJECT_ROOT}/android}"
ASSETS_VER="${ASSETS_VER:-3.0.5}"
GEN_DIR="${PROJECT_ROOT}/infra/assets/.gen"
ICON_BACKGROUND="${ICON_BACKGROUND:-#0b1220}"

log() { printf '[gen-launcher-icons] %s\n' "$1"; }
die() { printf '[gen-launcher-icons] ОШИБКА: %s\n' "$1" >&2; exit 1; }

[ -f "$ICON_SVG" ] || die "не найден исходник иконки: $ICON_SVG"
[ -d "$APP_DIR" ] || die "не найден Android-проект: $APP_DIR"

# 1. Рендер SVG → PNG 1024×1024 (вход для @capacitor/assets).
mkdir -p "$GEN_DIR"
if command -v rsvg-convert >/dev/null 2>&1; then
  rsvg-convert -w 1024 -h 1024 "$ICON_SVG" -o "$GEN_DIR/icon-only.png"
elif command -v magick >/dev/null 2>&1; then
  magick -background none "$ICON_SVG" -resize 1024x1024 "$GEN_DIR/icon-only.png"
elif command -v convert >/dev/null 2>&1; then
  convert -background none "$ICON_SVG" -resize 1024x1024 "$GEN_DIR/icon-only.png"
else
  die "нужен конвертер SVG→PNG: rsvg-convert (librsvg2-bin) или ImageMagick (magick/convert)"
fi
[ -s "$GEN_DIR/icon-only.png" ] || die "не удалось отрендерить PNG из $ICON_SVG"

# 2. Генерация Android-ресурсов. Версия @capacitor/assets зафиксирована
#    для воспроизводимости; запускается через npx без установки в package.json.
log "генерация launcher-ресурсов (@capacitor/assets@${ASSETS_VER})"
( cd "$PROJECT_ROOT" && npx --yes "@capacitor/assets@${ASSETS_VER}" generate \
    --android \
    --assetPath "$GEN_DIR" \
    --iconBackgroundColor "$ICON_BACKGROUND" \
    --iconBackgroundColorDark "$ICON_BACKGROUND" )

# 3. Проверка результата: ключевые ресурсы обновлены и непусты.
for f in mipmap-mdpi/ic_launcher.png mipmap-xxxhdpi/ic_launcher.png mipmap-anydpi-v26/ic_launcher.xml; do
  [ -s "$APP_DIR/app/src/main/res/$f" ] || die "не сгенерирован ресурс $f"
done

log "готово: launcher-ресурсы обновлены в $APP_DIR/app/src/main/res"
