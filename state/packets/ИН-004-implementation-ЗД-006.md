# Task Packet: ИН-004 / implementation — ЗД-006

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Контракт узла `ЗД-006` из `docs/tree.yaml`.

## ЗД-006 (контракт)

- parent: РШ-015
- title: AccountService: category_id, способ оплаты, очистка у доходов
- input_contract: `AccountRepository`; `CategoryRepository`; `Validation`;
  `Account{type, categoryId, paymentMethod, paymentValue}`
- output_contract: `AccountService.create/update` сохраняют `categoryId`,
  `paymentMethod`/`paymentValue` (перезапись); при `type=in` пара принудительно очищается до
  `null`; невалидные поля → `errors` без записи
- security: инвариант 5 — у `type=in` способ оплаты (PII) не хранится: очистка при сохранении
  и при смене типа `out→in`
- test_refs: КП-005, КП-008, КП-009, КП-010, КП-013, КП-014
- write_files: `src/services/account-service.ts`, `tests/services/account-service.test.ts`
- parallel_group: pg-4
- depends_on: [ЗД-002, ЗД-003]

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-006`, `РШ-015`, КП-005/008/009/010/013/014.
- `docs/arch/ИН-004/api/contracts.md`, `adr/004-income-payment-hidden-contract.md`, `architecture.md`.
- `docs/initiatives/ИН-004/ТЗ.md`.
- код `src/services/`, `src/data/account-repository.ts`, `src/domain/validation.ts`.

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; тесты зелёные; узел ИК в `docs/tree.yaml` для ЗД-006.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-006; `docs/tree.yaml` — узел ИК ЗД-006.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI не менять; `run.json` и Handoff других шагов
  не читать. Секреты не читать.
