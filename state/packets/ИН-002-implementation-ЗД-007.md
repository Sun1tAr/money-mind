# Task Packet: ИН-002 / implementation / ЗД-007

## Цель
Реализовать **ЗД-007** — `NotificationScheduler`: `reschedule()` (вхождения по горизонту → plan → сверка с `listPending` → schedule/cancel), `cancelForAccount(accountId, period)` идемпотентно (после подтверждения, включая срабатывание на сегодня), `onSettingsChanged()`; пересборка на старте/возврате, после сохранения настроек и загрузки устройства. TDD с фейковым `NotificationGateway`.

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-007` (`input_contract`, `output_contract`, `test_refs`, `write_files`) + КП-001/003/005/007/016/017/018.
- `docs/arch/ИН-002/api/contracts.md` — контракт `NotificationScheduler` (§5); `docs/arch/ИН-002/architecture.md` — §потоки/отказы.
- `src/services/reminder-planner.ts` (ЗД-003), `src/services/notification-presenter.ts` (ЗД-004), `src/native/notification-gateway.ts` (ЗД-005, порт), `src/services/notification-settings-service.ts` (ЗД-006).
- `src/services/month-view-service.ts` (вхождения `Occurrence[]`).
- `docs/initiatives/ИН-002/ТЗ.md` — §3 (прекращение после подтверждения).

## Бюджет
- Файлов: ≤ 6, строк: ≤ 1200, 1 основной проход.

## Выход
- `src/services/notification-scheduler.ts` — оркестратор.
- `tests/services/notification-scheduler.test.ts` (режимы, прекращение включая «сегодня», идемпотентность, пересборка; фейковый gateway).
- Узел `ИК-*` под `ЗД-007` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-007 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/services/notification-scheduler.ts`, `projects/money-mind/tests/services/notification-scheduler.test.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-007`.

## Критерий приёмки шага
- Тесты/`typecheck`/`lint` зелёные; КП-001/003/005/007/016/017/018 покрыты; `cancelForAccount` идемпотентна и учитывает срабатывание на сегодня; пересборка на старте/изменении настроек; фейковый gateway (не нативный адаптер).
