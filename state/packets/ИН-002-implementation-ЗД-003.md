# Task Packet: ИН-002 / implementation / ЗД-003

## Цель
Реализовать **ЗД-003** — чистая функция `ReminderPlanner.plan()` (расписание напоминаний) по TDD, с детерминированными ключами и числовым горизонтом ≥ 2 месяцев (условие H4b F1).

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-003` (`input_contract`, `output_contract`, `test_refs`, `write_files`) + КП-001, КП-007.
- `docs/arch/ИН-002/api/contracts.md` — §1–3 (типы `Occurrence`, `ReminderSpec`, контракт `ReminderPlanner`); `docs/arch/ИН-002/architecture.md` — §планирование; `adr/003-reminder-scheduling.md`.
- `src/domain/notification-types.ts` (типы из ЗД-001).
- Существующий `MonthViewService` (`src/services/month-view-service.ts`) — форма `Occurrence[]` (только чтение).
- `docs/initiatives/ИН-002/ТЗ.md` — §3 (режимы).

## Бюджет
- Файлов: ≤ 6, строк: ≤ 900, 1 основной проход.

## Выход
- `src/services/reminder-planner.ts` — `plan(input): ReminderSpec[]`: срабатывания только в `(now, horizonEnd]`, не после `dueDate`; детерминированные `key` (accountId + дата + kind); константа `HORIZON_DAYS ≥ 2 календарных месяцев` (F1).
- `tests/services/reminder-planner.test.ts` (режимы off/two_dates/daily; границы; часовой пояс).
- Узел `ИК-*` под `ЗД-003` в `docs/tree.yaml`.
- Коммиты `b4e(ИН-002/impl): ЗД-003 …`; Handoff.

## Разрешённая запись
- `projects/money-mind/src/services/reminder-planner.ts`, `projects/money-mind/tests/services/reminder-planner.test.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-003`.

## Критерий приёмки шага
- Тесты/`typecheck`/`lint` зелёные; КП-001/КП-007 покрыты; детерминизм ключей; горизонт числовой и ≥ 2 мес (F1); типы из ЗД-001 не переопределяются.
