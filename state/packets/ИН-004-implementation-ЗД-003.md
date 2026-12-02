# Task Packet: ИН-004 / implementation — ЗД-003

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Контракт узла `ЗД-003` из `docs/tree.yaml`.

## ЗД-003 (контракт)

- parent: РШ-012
- title: Валидация ИН-004 (сумма, категория, способ оплаты, allow-list http(s))
- input_contract: доменные вводы `amountMinor`, `name`, `paymentMethod`, `paymentValue`, `type`;
  правила ИН-001 наследуются без изменения
- output_contract: `Validation` возвращает `FieldError[]`; сумма — целое ≥ 0; имя категории
  непустое ≤ 40; `paymentMethod ∈ {link,app,bank,null}`; `paymentValue` — абсолютный `http(s)`
  URL для `link`, непустой для `bank`, пустой для `app`; при `type=in` пара принудительно `null`
- security: TM-N4 — allow-list схем `http(s)` для `payment_method=link`
- test_refs: КП-001, КП-008, КП-009, КП-010, КП-013
- write_files: `src/domain/validation.ts`, `tests/domain/validation.test.ts`
- parallel_group: pg-2
- depends_on: [ЗД-001]

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-003`, `РШ-012`, КП-001/008/009/010/013.
- `docs/arch/ИН-004/api/contracts.md`, `threat-model.md`.
- `docs/initiatives/ИН-004/ТЗ.md`.
- код `src/domain/` (типы v2 из ЗД-001).

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; тесты зелёные; узел ИК в `docs/tree.yaml` для ЗД-003.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-003; `docs/tree.yaml` — узел ИК ЗД-003.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI не менять; `run.json` и Handoff других шагов
  не читать. Секреты не читать.
