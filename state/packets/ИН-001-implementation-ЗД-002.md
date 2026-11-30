# Task Packet: ИН-001 / implementation / ЗД-002

## Цель
Реализовать слой хранилища (ЗД-002, РШ-013): схему SQLite, миграции и репозитории по TDD;
тесты — на реальном движке (in-memory SQLite), покрыть КП-004, КП-005, КП-013.

## Контекст
Тулчейн проекта ещё не создан (нет корневого `package.json`); ЗД-001 уже сделана через
Node ≥ 22.18 (нативный type-stripping) + встроенный `node:test`. Для БД можно использовать
встроенный `node:sqlite` (Node ≥ 22.5) как драйвер `Db` для тестов. Корневой манифест — ЗД-008.

## Входы (читать только это)
- `docs/tree.yaml` — узлы `ЗД-002`, `ЗД-001`, `РШ-013`, `ТР-003`, `ТР-010`, `КП-004`, `КП-005`, `КП-013`.
- `docs/arch/ИН-001/api/contracts.md` — §4 (контракты репозиториев), §2 (типы), §6 (ошибки).
- `docs/arch/ИН-001/data-model.md` — §1..§4 (сущности, ключи, ограничения), §8 (миграции).
- `src/domain/types.ts` — типы из ЗД-001.

## Бюджет
- 1 проход, ≤15 файлов, ≤2000 строк; вне бюджета — `BLOCKED`.

## Выход
- `src/data/db.ts` — контракт драйвера `Db` (абстракция, чтобы устройство и тесты использовали разные реализации).
- `src/data/schema.ts` — DDL: таблицы `ACCOUNT`, `CONFIRMATION`, `schema_version`; `UNIQUE(account_id, period)`, `FK ... ON DELETE CASCADE`, индекс по `account_id`.
- `src/data/migrations.ts` — аддитивные идемпотентные миграции.
- `src/data/account-repository.ts`, `src/data/confirmation-repository.ts` — реализации `AccountRepository`/`ConfirmationRepository` (`api/contracts.md §4`), включая идемпотентный `confirm` и каскадное `delete`.
- `tests/data/repositories.test.ts` — на in-memory SQLite: create/get/list/update/delete, каскад, идемпотентный confirm, UNIQUE.
- Узел ИК (parent `ЗД-002`) в `docs/tree.yaml`.
- Коммит `b4e(ИН-001/impl): ЗД-002 …`; Handoff по форме skill `lean-context`.

## Запись
- `projects/money-mind/src/**`, `projects/money-mind/tests/**`
- `projects/money-mind/docs/tree.yaml` — только узел ИК под `ЗД-002`.

## Критерий приёмки шага
- Тесты зелёные на реальном in-memory SQLite; подтверждения без счёта невозможны (FK) — покрыто.
- `delete` каскаден и идемпотентен; `confirm` не создаёт дубль при повторе (покрытие КП-004/005/013).
- Контракт `api/contracts.md §4` соблюдён; КП не менялось.
