# Handoff: ИН-001 / implementation / ЗД-002

**STATUS:** READY_FOR_REVIEW
**TASK:** ЗД-002  **TESTS:** added 20 (39 total, all passed)  **BUILD:** ok (node --test)
**COVERAGE:** 99.47% (новые модули `src/data` — 100%)
**COMMIT:** b606ee7 (код+тесты), de9333a (узел ИК-002)
**CHANGED:** `src/data/{db,schema,migrations,account-repository,confirmation-repository}.ts`, `tests/data/repositories.test.ts`, `docs/tree.yaml`

## Выполнено
- Реализован слой хранилища по TDD: `db.ts` (контракт драйвера `Db`), `schema.ts` (DDL), `migrations.ts` (аддитивные идемпотентные), `account-repository.ts`, `confirmation-repository.ts` (`api/contracts.md §4`), `tests/data/repositories.test.ts`.
- Тесты — на реальном движке: встроенный `node:sqlite`, база `:memory:` (без подмены движка).
- Узел `ИК-002` (parent `ЗД-002`) добавлен в `docs/tree.yaml`.

## Решения
- Контракт `Db` (`exec`/`run`/`all`/`transaction`/`close`) асинхронный — совместим с плагином SQLite устройства (ЗД-008); тестовая in-memory реализация поверх `node:sqlite` в тесте, устройство реализует тот же контракт.
- Инварианты `data-model §6` в схеме: `PK id`, `UNIQUE(account_id, period)`, `FK ... ON DELETE CASCADE`, `INDEX(account_id)`, `CHECK` по типу/сумме/числам 1..31. Каскад — на уровне FK; `delete` идемпотентен.
- `confirm` — upsert `ON CONFLICT(account_id, period) DO UPDATE SET confirmed_at`; при повторе `id` стабилен, дубля нет.
- `snake_case` (БД) ↔ `camelCase` (домен); `null` ↔ `undefined` для `link`/`description`.
- Новых зависимостей нет — только встроенные `node:sqlite`, `node:crypto`, `node:test`.

## Проверки
- `node --test`: **39 passed / 0 failed** (19 domain + 20 data).
- Покрытие: 99.47 % строк; новые модули 100 % (ветви ≥ 96 %). Порог ≥ 70 % превышен.
- Покрыто: CRUD, CHECK, UNIQUE-дубль, FK-отказ подтверждения без счёта, каскад (КП-013), идемпотентность `confirm` (КП-004/005), независимость периодов, `clearForAccount`.

## Осталось / ограничения
- `node:sqlite` экспериментальный — печатается `ExperimentalWarning` (на результат не влияет).
- `gen-views.py` не запускался (вне зоны записи роли); `git push` не выполнялся.

## Для следующего шага
- Reviewer: diff коммитов `b606ee7`, `de9333a`, КП-004/005/013, `api/contracts.md §4`, `data-model.md §1..§4`, §8.
