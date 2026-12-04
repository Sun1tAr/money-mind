# Task Packet: ИН-002 / implementation / ЗД-002

## Цель
Реализовать **ЗД-002** — схема БД v4 с таблицей `NOTIFICATION_SETTINGS` (singleton) и репозиторий настроек; аддитивная идемпотентная миграция v3→v4 (TDD).

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-002` (`input_contract`, `output_contract`, `test_refs`, `write_files`).
- `src/domain/notification-types.ts` — типы/дефолты из ЗД-001.
- `docs/arch/ИН-002/data-model.md` — §2–§4, §7; `docs/arch/ИН-002/api/contracts.md` — контракт `NotificationSettingsRepository`.
- Текущие `src/data/schema.ts`, `src/data/migrations.ts` (и точечно соседние репозитории — как образец).
- Узлы КП-006, КП-007, КП-015.

## Бюджет
- Файлов: ≤ 8, строк: ≤ 1200, 1 основной проход.

## Выход
- `src/data/schema.ts` (v4), `src/data/migrations.ts` (v3→v4, одна транзакция), `src/data/notification-settings-repository.ts` (get/upsert singleton).
- `tests/data/migration-v4.test.ts`, `tests/data/notification-settings-repository.test.ts`.
- Узел `ИК-*` под `ЗД-002` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-002 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/data/{schema.ts,migrations.ts,notification-settings-repository.ts}`, `projects/money-mind/tests/data/{migration-v4.test.ts,notification-settings-repository.test.ts}`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-002`.

## Критерий приёмки шага
- Тесты/`typecheck`/`lint` зелёные; миграция аддитивна и идемпотентна; singleton с CHECK-ограничениями и значением по умолчанию; контракт `NotificationSettingsRepository` соблюдён; КП-006/007/015 покрыты.
