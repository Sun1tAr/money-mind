# Handoff: ИН-006 / cicd / finalize (G7)

STATUS: READY_FOR_G7  CI: valid  LOCAL_COMPOSE: up_ok  STAGE_EMULATION: n/a

## Выполнено
- Сверены `customer/guides/**` ↔ `infra/**`, `.github/workflows/ci.yml`, `docs/ci/pipeline.yaml`, `runtime.md`.
- Исправлены 2 расхождения (commit 9bdbe7c): `deploy.md` §3 ссылка на раздел/шаг для `ANDROID_KEYSTORE_BASE64`; `android-diagnostics.md` Шаг 0 (убрана «дата сборки»).

## Решения
- Stage-эмуляция «с нуля» n/a: серверного контура нет (доставка через GitHub Release). Выполнена эмуляция локального контура: `compose config` ok; `--profile prototype up -d` → оба сервиса healthy; smoke `/healthz` ok, `/ИН-006/prototype/` 200; `down -v` ok.

## Проверки
- Таблица переменных без пустых ячеек; порядок сборки/версии/теги соответствуют CI; имена плагина/маркеры совпадают с `check-apk-assets.sh`.

## Осталось
- Для G7 §4 «эмуляция stage с нуля» — формально n/a (зафиксировать в запросе заказчику/PO).

## Ограничения
- Секреты не читались; локальные security/launcher-скрипты — в CI.
