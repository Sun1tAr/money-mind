# Task Packet: ИН-006 / implementation / ЗД-024

## Цель
Реализовать ЗД-024 «CategoryService — переименование, удаление с подтверждением, listWithCounts» по TDD; оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-024, РШ-011, ТР/КП-024, КП-025, КП-026
- `docs/arch/ИН-006/contracts.md` — §1, §4
- `src/data/category-repository.ts`, `src/data/account-repository.ts` (ЗД-023)
- `src/domain/validation.ts` — `normalizeCategoryName`, `validateCategoryName` (ЗД-020)
- `src/services/category-service.ts`, `tests/services/category-service.test.ts`

## Контракт (из узла ЗД-024)
- `CategoryService.rename(id, name)`: проверка (непустое ≤40, уникальность по нормализованному ключу) и переименование.
- `remove(id, confirmed)`: удаление только при `confirmed=true` — правило сервиса, не UI (КП-025, КП-026).
- `listWithCounts(): CategoryView[]` (имя + число счетов) для S5.
- Транзакция удаления — `CategoryRepository.remove` (F-06).
- test_refs: КП-024, КП-025, КП-026.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (2) + ИК.

## Выход
- Код и тесты; узел ИК в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): ЗД-024 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/services/category-service.ts`, `tests/services/category-service.test.ts`, `docs/tree.yaml` (только узел ИК для ЗД-024).

## Критерий приёмки шага
- Тесты зелёные; правило `confirmed` в сервисе (не в UI); КП-024/025/026 покрыты; существующие тесты не сломаны.
