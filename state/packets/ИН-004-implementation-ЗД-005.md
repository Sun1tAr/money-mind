# Task Packet: ИН-004 / implementation — ЗД-005

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Контракт узла `ЗД-005` из `docs/tree.yaml`.

## ЗД-005 (контракт)

- parent: РШ-007
- title: ConfirmationService: подтверждение с фактической суммой
- input_contract: `ConfirmationRepository.confirm(accountId, period, actualAmountMinor)`;
  `Validation` суммы
- output_contract: `ConfirmationService.confirm(accountId, period, actualAmountMinor)` —
  идемпотентный upsert `(account_id, period)` с `actual_amount_minor`; единственный путь записи
  `CONFIRMATION` (F4); сохранение поведения «оплачено/получено» и скрытия подтверждённых
- test_refs: КП-002, КП-003, КП-004
- write_files: `src/services/confirmation-service.ts`, `tests/services/confirmation-service.test.ts`
- parallel_group: pg-3
- depends_on: [ЗД-002, ЗД-003]

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-005`, `РШ-007`, КП-002/003/004.
- `docs/arch/ИН-004/api/contracts.md`, `adr/001-actual-amount-confirmation.md`, `architecture.md`.
- `docs/initiatives/ИН-004/ТЗ.md`.
- код `src/services/`, `src/data/confirmation-repository.ts`, `src/domain/validation.ts`.

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; тесты зелёные; узел ИК в `docs/tree.yaml` для ЗД-005.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-005; `docs/tree.yaml` — узел ИК ЗД-005.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI не менять; `run.json` и Handoff других шагов
  не читать. Секреты не читать.
