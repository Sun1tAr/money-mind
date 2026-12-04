# Task Packet: ИН-002 / implementation / ЗД-006

## Цель
Реализовать **ЗД-006** — `NotificationSettingsService`: `get()` (значения по умолчанию без записи) и `save()` с валидацией `HH:MM` (00:00–23:59; ошибка T-34, запись не выполняется), upsert singleton с `updated_at`. TDD.

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-006` (`input_contract`, `output_contract`, `test_refs`, `write_files`) + КП-006/007/015.
- `docs/arch/ИН-002/api/contracts.md` — контракт `NotificationSettingsService` (§2); `docs/arch/ИН-002/data-model.md` — §2.
- `src/domain/notification-types.ts` (типы/дефолты ЗД-001); `src/data/notification-settings-repository.ts` (ЗД-002).
- `docs/ui/ИН-002/UI-спецификация.md` — §8 (текст ошибки T-34).

## Бюджет
- Файлов: ≤ 5, строк: ≤ 800, 1 основной проход.

## Выход
- `src/services/notification-settings-service.ts` — `get()`/`save()`; валидация `HH:MM`; ошибка T-34 без записи.
- `tests/services/notification-settings-service.test.ts` (КП-006/007/015).
- Узел `ИК-*` под `ЗД-006` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-006 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/services/notification-settings-service.ts`, `projects/money-mind/tests/services/notification-settings-service.test.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-006`.

## Критерий приёмки шага
- Тесты/`typecheck`/`lint` зелёные; `get()` не пишет; `save()` валидирует время и не пишет при ошибке (T-34); upsert singleton обновляет `updated_at`; КП-006/007/015 покрыты.
