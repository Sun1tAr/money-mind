# Task Packet: ИН-006 / implementation / ЗД-023

## Цель
Реализовать ЗД-023 «Репозитории: rename и remove категории (единая транзакция удаления), счётчики» по TDD; оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-023, РШ-010, ТР/КП-024, КП-025, КП-026
- `docs/arch/ИН-006/data-model.md` — v3, §4
- `docs/arch/ИН-006/contracts.md` — §1, §4
- `docs/arch/ИН-006/H4b.md` — F-06
- `src/data/category-repository.ts`
- `src/data/account-repository.ts`
- `tests/data/repositories.test.ts`

## Контракт (из узла ЗД-023)
- `CategoryRepository.rename(id, name)` — обновляет `name` и `name_key`, проверка уникальности.
- `CategoryRepository.remove(id)` — единая транзакция: `UPDATE ACCOUNT SET category_id = NULL WHERE category_id = ?`, затем `DELETE FROM CATEGORY`; без потери данных (F-06).
- `countAccountsByCategory(id)`; `AccountRepository.clearCategoryByCategory(categoryId)` и `countByCategory(categoryId)`.
- Единый владелец транзакции удаления (F-06).
- test_refs: КП-024, КП-025, КП-026.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (3) + ИК.

## Выход
- Код и тесты; узел ИК в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): ЗД-023 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/data/category-repository.ts`, `src/data/account-repository.ts`, `tests/data/repositories.test.ts`, `docs/tree.yaml` (только узел ИК для ЗД-023).

## Критерий приёмки шага
- Тесты зелёные (включая `tests/data/repositories.test.ts`, обновлённый до v3); КП-024/025/026 покрыты на уровне репозиториев; транзакция удаления едина (F-06); существующие тесты не сломаны.
