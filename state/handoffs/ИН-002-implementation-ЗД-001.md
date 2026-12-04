## Выполнено
- TDD: `src/domain/notification-types.ts` — типы `Direction`, `ReminderMode`, `ReminderKind`, `ReminderSpec`, `NotificationSettings`, `PendingReminder`, `PermissionState`, `DEFAULT_NOTIFICATION_SETTINGS` (12:00, `two_dates`, `showAmount=false`).
- `tests/domain/notification-types.test.ts` — 6 тестов (КП-006, КП-007).
- Узел `ИК-048` под `ЗД-001` в `docs/tree.yaml` (`commit: bbe2d70`, `test_refs: [КП-006, КП-007]`).
- Коммиты `bbe2d70` (реализация), `181e86e` (ИК-048).

## Решения
- Единственное определение типов/дефолтов; ниже по DAG не переопределяются.
- `DEFAULT_NOTIFICATION_SETTINGS` иммутабелен (`Object.freeze` + `satisfies`).
- ИК-048 — следующий сквозной номер (ИК-001…047 в архиве).

## Проверки
- `node --test` целевого файла → 6 pass; `npm test` → 274 pass, 0 fail; `typecheck`/`lint` ok; покрытие модуля 100%.

## Осталось
- `gen-views.py` — за менеджером. Полное поведенческое покрытие КП-006/007 — в ЗД-002/003/006/009.

## Ограничения
- Изменены только 3 разрешённых файла; контракты не менялись; секреты не читались.

## Для следующего шага
- ЗД-002…ЗД-010 импортируют типы и дефолты из `src/domain/notification-types.ts`.

Изменённые файлы (заявленные):
- `projects/money-mind/src/domain/notification-types.ts`
- `projects/money-mind/tests/domain/notification-types.test.ts`
- `projects/money-mind/docs/tree.yaml` (ИК-048)
