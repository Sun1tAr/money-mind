# Handoff: ИН-001 / implementation / ЗД-003

**STATUS:** READY_FOR_REVIEW
**TASK:** ЗД-003  **TESTS:** added 12, passed 12/12 (full suite 64/64)  **BUILD:** ok (Node v22.20.0, type-stripping)
**COVERAGE:** 100% line / 100% branch / 100% funcs (`src/services/month-view-service.ts`)
**COMMIT:** fa3ee9e (код+тесты), 79da245 (узел ИК-003)
**CHANGED:** `src/services/month-view-service.ts`, `tests/services/month-view-service.test.ts`, `docs/tree.yaml` (только ИК-003)

## Выполнено
- `LocalMonthViewService` (интерфейс `MonthViewService`, contracts §5) в `src/services/month-view-service.ts`:
  - `build(period, { hideDone })` → `Occurrence[]` из `AccountRepository.list()` и `ConfirmationRepository.listByPeriod(period)`;
  - сортировка по возрастанию `planDay` (стабильный sort);
  - `planDate` — день нормализован к длине месяца (`min(planDay, дней_в_месяце)`);
  - `dueDate` — следующий месяц при `dueDay < planDay` (с переходом через год), иначе тот же месяц; день нормализован;
  - `done = Confirmation(accountId, period)`; при `hideDone` подтверждённые исключены;
  - валидация входа: период строго `^YYYY-MM$`, иначе `RangeError`.
- `tests/services/month-view-service.test.ts` (12 тестов) на реальном `node:sqlite` (in-memory) через публичную границу `build`.
- Узел `ИК-003` (parent `ЗД-003`, `commit: fa3ee9e`).

## Решения
- DI через конструктор `new LocalMonthViewService({ accounts, confirmations })`; контракт `MonthViewService` без изменений.
- `done` вычисляется одним `listByPeriod(period)` в `Set` (без N+1).
- Даты — из числовых компонентов периода через `Date.UTC` (без разбора строк-дат), таймзона не влияет.
- Новых зависимостей нет.

## Проверки
- TDD: красная (модуль отсутствовал) → реализация → зелёная.
- `node --test tests/services/month-view-service.test.ts` — 12 passed, 0 failed.
- `node --test` (весь проект) — 64 passed, 0 failed (регрессий нет).
- Покрытие по модулю — 100% line/branch/funcs. `yaml.safe_load(docs/tree.yaml)` — ok.
- `git status` — закоммичены только мои пути; файлы параллельной задачи не тронуты.

## Осталось
- Ничего по ЗД-003. Типчек/линтер в проекте не настроены — не запускались.

## Ограничения
- Контракт §2/§5, КП, РШ и архитектура не менялись; секреты не читались; `git push` не выполнялся.

## Для следующего шага
- Reviewer: diff `fa3ee9e` + `79da245`, КП-001/008/011/015, `api/contracts.md §5`, `data-model.md §6`. Внимание: стабильность сортировки при равных `planDay`, нормализация 31-го числа, переход `dueDate` через декабрь.
