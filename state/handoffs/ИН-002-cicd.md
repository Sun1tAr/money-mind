## Выполнено
- Дельта ИН-002 в `.github/workflows/ci.yml`: шаг `Notification controls (ИН-002)` (`bash infra/scripts/check-notifications-controls.sh`); триггеры/секреты/версия/`release` не менялись.
- Новый guard `infra/scripts/check-notifications-controls.sh` (read-only): наличие `@capacitor/local-notifications` в `package.json` и разрешений `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED` в `AndroidManifest.xml`.
- `infra/scripts/check-apk-assets.sh` расширен проверкой плагина уведомлений в ассетах и APK (F5).
- `docs/ci/pipeline.yaml` — блок дельты ИН-002, шаг `notification-controls`, плагин в `apk`.
- `customer/guides/deploy.md` — раздел «Изменения в релизе ИН-002», «Шаг 5. Разрешить напоминания», smoke 9–10, glossary, чек-лист, ошибки.
- `infra/README.md` — строка таблицы и раздел ИН-002.

## Решения
- Версия не меняется (`v0.5.<run_number>`) по `runtime.md §6`.
- Зависимость и разрешения — проверяемые guard-ом в CI (не «на словах»).
- `package.json`/`AndroidManifest.xml` не редактировались (вне allowlist) — зона реализации; guard валит сборку до их правки (forward-guard, ожидаемо красный).

## Проверки
- `bash -n` для 4 скриптов → 0; `docker compose -f infra/compose.local.yaml config -q` → 0, `up -d` → `web` healthy, `down` → ok.
- YAML `ci.yml`/`pipeline.yaml` парсятся; guard печатает 5 отсутствующих пунктов (ожидаемо).
- `customer/guides/` сверены с `infra/`; секретов нет.

## Осталось
- Владельцу (`реализация`): добавить зависимость и 4 разрешения (F5) → `quality` позеленеет.
- Unit-тесты/миграция v4 — зона реализации; ручная приёмка уведомлений — H6.

## Ограничения
- Рантайм уведомлений ОС локально не воспроизводится (H6).
- `shellcheck` недоступен — только `bash -n`.

## Для следующего шага
- G5: `compose config` ok, `bash -n` ok, `deploy.md` без пустых ячеек, секретов нет; `quality` — зелёный после правок владельца.
- G7: `finalize` guides по факту; эмуляция не нужна (сервера нет).

Изменённые файлы (заявленные):
- `projects/money-mind/.github/workflows/ci.yml`
- `projects/money-mind/docs/ci/pipeline.yaml`
- `projects/money-mind/infra/scripts/check-notifications-controls.sh` (новый)
- `projects/money-mind/infra/scripts/check-apk-assets.sh`
- `projects/money-mind/infra/README.md`
- `projects/money-mind/customer/guides/deploy.md`
