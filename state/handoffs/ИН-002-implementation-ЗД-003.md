## Выполнено
- `src/services/reminder-planner.ts` — `ReminderPlanner.plan()`: срабатывания в `(now, horizonEnd]`, не после `dueDate`; режимы off/two_dates/daily; ключи `accountId:дата:kind`; `HORIZON_DAYS = 62` (F1); время по поясу устройства.
- `tests/services/reminder-planner.test.ts` — 15 тестов (КП-001, КП-007).
- Узел `ИК-050` под `ЗД-003`. Коммиты `9b6d642` (код+тесты), `f910e2c` (ИК-050).

## Решения
- `HORIZON_DAYS = 62` (макс. двух смежных месяцев); `kind` due/plan/intermediate; пустые тексты заполняет `NotificationPresenter` (ЗД-004); дедуп по ключу + сортировка; невалидный `remindTime` → ошибка.

## Проверки
- `npm test` 303/0; `typecheck`/`lint`/`build` ok; покрытие модуля 100% stmts, 91.1% branch; TZ-тест (Asia/Tokyo).

## Осталось
- `gen-views` после ИК — за менеджером.

## Ограничения
- e2e/device не запускались (чистая unit-логика); секреты не читались.

## Для следующего шага
- Reviewer: diff `9b6d642`/`f910e2c`, КП-001/007, §3 `contracts.md`, `adr/003`; внимание на пустые тексты (ЗД-004) и граничный `kind` при `planDate === dueDate`.

Изменённые файлы (заявленные):
- `projects/money-mind/src/services/reminder-planner.ts`
- `projects/money-mind/tests/services/reminder-planner.test.ts`
- `projects/money-mind/docs/tree.yaml` (ИК-050)
