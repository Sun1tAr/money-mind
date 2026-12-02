# Task Packet: ИН-004 / implementation — ЗД-002

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Контракт узла `ЗД-002` из `docs/tree.yaml`.

## ЗД-002 (контракт)

- parent: РШ-008
- title: Репозитории данных v2 (ACCOUNT, CONFIRMATION, CATEGORY)
- input_contract: `Db` (SQLite) со схемой v2; контракты репозиториев
  `list/get/create/update/delete`, `confirm/isConfirmed/listByPeriod/clearForAccount`
- output_contract: `SqliteAccountRepository` с `category_id`/`payment_method`/`payment_value`;
  `SqliteConfirmationRepository` с `actual_amount_minor`; новый `SqliteCategoryRepository`
  (`create`/`list`); `createDeviceStorage` собирает три репозитория
- test_refs: КП-002, КП-003, КП-005, КП-006
- write_files: `src/data/account-repository.ts`, `src/data/confirmation-repository.ts`,
  `src/data/category-repository.ts`, `src/data/device-storage.ts`,
  `tests/data/repositories.test.ts`
- parallel_group: pg-2
- depends_on: [ЗД-001]

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-002`, `РШ-008`, КП-002/003/005/006.
- `docs/arch/ИН-004/data-model.md`, `api/contracts.md`.
- `docs/initiatives/ИН-004/ТЗ.md`.
- код `src/data/` (схема v2 из ЗД-001).

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; тесты зелёные; узел ИК в `docs/tree.yaml` для ЗД-002.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-002; `docs/tree.yaml` — узел ИК ЗД-002.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI не менять; `run.json` и Handoff других шагов
  не читать. Секреты не читать.
