#!/usr/bin/env bash
#
# Проверка обязательных security-контролей ИН-004 (risk: high).
#
# Назначение: сделать проверяемыми на сборке жёсткие контроли из threat-model ИН-004
# (docs/arch/ИН-004/threat-model.md, §5) и решения H4b (customer/approvals/ИН-004-H4b.md):
#   TM-N2  PII (номер карты/телефона) не уходит в облачный auto-backup  -> android:allowBackup="false";
#   TM-N3  реквизиты не попадают в логи                                 -> нет логирования payment_* полей;
#   TM-N4  ссылка только http(s), запрет cleartext-переходов             -> usesCleartextTraffic="false".
#
# Контроли TM-N4 (allow-list схем) и TM-N5 (транзакционная миграция v1->v2) доказываются
# unit-тестами (tests/domain/validation.test.ts, tests/data/*.test.ts) — запускаются шагом
# тестов CI; здесь проверяется только статически проверяемое (манифест, исходники).
#
# Скрипт идемпотентен, только читает файлы, не меняет репозиторий.
# Использование (из корня репозитория или откуда угодно):
#   bash infra/scripts/check-security-controls.sh
# Код возврата: 0 — все обязательные контроли на месте; 1 — контроль нарушен.
set -euo pipefail

# Корень репозитория — относительно расположения самого скрипта (infra/scripts/../..).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

MANIFEST="$ROOT/android/app/src/main/AndroidManifest.xml"
SRC_DIR="$ROOT/src"

fail=0

echo "== Security-контроли ИН-004 (risk: high) =="

# --- TM-N2: PII не покидает устройство через auto-backup ---------------------
if [ ! -f "$MANIFEST" ]; then
  echo "FAIL TM-N2: не найден AndroidManifest.xml: $MANIFEST"
  exit 1
fi
if grep -q 'android:allowBackup="false"' "$MANIFEST"; then
  echo "OK   TM-N2: android:allowBackup=\"false\" — PII не уходит в облачный бэкап"
else
  echo "FAIL TM-N2: в AndroidManifest.xml отсутствует android:allowBackup=\"false\""
  echo "     (обязательный контроль: реквизиты карты/телефона — персональные данные)"
  fail=1
fi

# --- TM-N4 (часть): запрет cleartext-трафика ----------------------------------
if grep -q 'android:usesCleartextTraffic="false"' "$MANIFEST"; then
  echo "OK   TM-N4: android:usesCleartextTraffic=\"false\" — только http(s)-переходы"
else
  echo "FAIL TM-N4: в AndroidManifest.xml отсутствует android:usesCleartextTraffic=\"false\""
  fail=1
fi

# --- TM-N3: реквизиты не логируются -------------------------------------------
# Ищем вызовы логирования, упоминающие поля способа оплаты (payment_method/payment_value).
# Совпадение = реквизиты могут попасть в логи/отчёты об ошибках.
LOG_PATTERN='console\.(log|warn|error|info|debug)[^;]*(payment_value|payment_method)'
if [ -d "$SRC_DIR" ]; then
  if matches="$(grep -rEn "$LOG_PATTERN" "$SRC_DIR" 2>/dev/null)"; then
    echo "FAIL TM-N3: найдено логирование реквизитов способа оплаты:"
    printf '%s\n' "$matches" | sed 's/^/     /'
    fail=1
  else
    echo "OK   TM-N3: логирование payment_method/payment_value в src/ не обнаружено"
  fi
else
  echo "SKIP TM-N3: каталог исходников не найден: $SRC_DIR"
fi

echo "-----------------------------------------------"
if [ "$fail" -ne 0 ]; then
  echo "ИТОГ: security-контроли ИН-004 НАРУШЕНЫ — сборка остановлена."
  exit 1
fi
echo "ИТОГ: обязательные security-контроли ИН-004 на месте."
