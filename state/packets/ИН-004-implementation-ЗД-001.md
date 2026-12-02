# Task Packet: ИН-004 / implementation — ЗД-001

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Реализация по контракту узла `ЗД-001` из
`docs/tree.yaml`.

## ЗД-001 (контракт)

- parent: РШ-017
- title: Схема v2, доменные типы и миграция v1→v2
- input_contract: схема v1 (`ACCOUNT` с полем `link`, `CONFIRMATION` без `actual_amount_minor`,
  `schema_version=1`) и доменные типы Account/Confirmation
- output_contract: `schema_version=2`; таблица `CATEGORY(id, name, created_at, updated_at)`;
  `ACCOUNT.category_id` (FK nullable), `payment_method` (`link|app|bank|null`), `payment_value`
  (nullable); `CONFIRMATION.actual_amount_minor` (nullable); миграция v1→v2 транзакционная,
  аддитивная, идемпотентная; backfill `out`+`link` → `payment_method=link`/`payment_value`
  (значения вне `http(s)` не открываются — F3); типы Account/Category/Confirmation/PaymentMethod
- security: TM-N5 — миграция в одной транзакции; сбой оставляет `schema_version=1` без частичных изменений
- test_refs: КП-002, КП-003, КП-015
- write_files: `src/domain/types.ts`, `src/data/schema.ts`, `src/data/migrations.ts`,
  `tests/data/schema-diff.test.ts`, `tests/data/migration-v2.test.ts`
- parallel_group: pg-1
- depends_on: []

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-001`, `РШ-017`, КП-002/003/015.
- `docs/arch/ИН-004/data-model.md`, `architecture.md`, `adr/001-actual-amount-confirmation.md`.
- `docs/initiatives/ИН-004/ТЗ.md`.
- существующий код `src/domain/`, `src/data/` (текущая схема v1).

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; тесты `test_refs` зелёные; миграция идемпотентна и транзакционна.
- Узел ИК в `docs/tree.yaml` для ЗД-001.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-001.
- `docs/tree.yaml` — узел ИК ЗД-001.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI не менять; `run.json` и Handoff других шагов
  не читать. Секреты не читать.
