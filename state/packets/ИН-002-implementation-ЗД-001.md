# Task Packet: ИН-002 / implementation / ЗД-001

## Цель
Реализовать **ЗД-001** — модуль общих типов и значений по умолчанию уведомлений (TDD). Это подготовительный шаг: ниже по DAG типы не переопределяются.

## Входы (читать только это)
- `docs/tree.yaml` — узел `ЗД-001` (`input_contract`, `output_contract`, `test_refs`, `write_files`).
- `docs/arch/ИН-002/api/contracts.md` — §1–2 (типы/контракты), §4; `docs/arch/ИН-002/data-model.md` — §2 (значения по умолчанию).
- `docs/initiatives/ИН-002/ТЗ.md` — §3 (режимы, время по умолчанию 12:00), §5 (приватность).
- Узлы КП-006, КП-007 в `docs/tree.yaml` (критерии).
- Текущий стиль типов: точечно `src/domain/*` (например, `types.ts`), без чтения остального проекта.

## Бюджет
- Файлов: ≤ 6, строк: ≤ 900, проходов: 1 основной, планов: 1.
- Вне бюджета — `BLOCKED` с конкретным вопросом.

## Выход
- `src/domain/notification-types.ts` — экспорт `Direction`, `ReminderMode`, `ReminderKind`, `ReminderSpec`, `NotificationSettings`, `PendingReminder`, `PermissionState` и `DEFAULT_NOTIFICATION_SETTINGS` (12:00, `two_dates`, `showAmount=false`).
- `tests/domain/notification-types.test.ts`.
- Узел `ИК-*` под `ЗД-001` в `docs/tree.yaml` (`commit`, `test_refs`).
- Коммит `b4e(ИН-002/impl): ЗД-001 …`.
- Handoff по форме (выполнено/решения/проверки/осталось/ограничения/для следующего шага).

## Разрешённая запись
- `projects/money-mind/src/domain/notification-types.ts`, `projects/money-mind/tests/domain/notification-types.test.ts`.
- `projects/money-mind/docs/tree.yaml` — только узел `ИК` под `ЗД-001`.

## Критерий приёмки шага
- Тесты и `typecheck`/`lint` зелёные; экспортированные типы и дефолты точно соответствуют `api/contracts.md`/`data-model.md`; КП-006/КП-007 покрыты; типы ниже по DAG не переопределяются.
