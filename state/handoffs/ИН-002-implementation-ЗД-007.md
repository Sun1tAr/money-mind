## Выполнено
- `src/services/notification-scheduler.ts` — `LocalNotificationScheduler`: `reschedule()` (горизонт → plan → presenter → сверка с `listPending` → schedule/cancel), `cancelForAccount(accountId, period)` (диапазон `[planDate, dueDate]`, включая «сегодня», идемпотентно), `onSettingsChanged()`.
- `tests/services/notification-scheduler.test.ts` — 19 тестов (фейковый gateway). Узел `ИК-054`. Коммиты `8edbb84`, `2064864`.

## Решения
- Идемпотентность по `key`+`at`; отказы адаптера проглатываются (§7); `now` инъецируем; `cancelForAccount` восстанавливает даты через `MonthViewService.build`.

## Проверки
- `npm test` 363/0; `typecheck`/`lint`/`build` ok; покрытие модуля 100% lines.

## Осталось
- ЗД-008 (вызов `cancelForAccount` при подтверждении) и ЗД-010 (композиция) — вне пакета.

## Ограничения
- Реальная доставка/точность/локскрин — H6; повреждённые настройки (T-34) — за UI.

## Для следующего шага
- Reviewer: дифф-логика идемпотентности, «сегодня» в `cancelForAccount`, границы периода, проглатывание ошибок.

Изменённые файлы (заявленные):
- `projects/money-mind/src/services/notification-scheduler.ts`
- `projects/money-mind/tests/services/notification-scheduler.test.ts`
- `projects/money-mind/docs/tree.yaml` (ИК-054)
