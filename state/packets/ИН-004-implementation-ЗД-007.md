# Task Packet: ИН-004 / implementation — ЗД-007

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Контракт узла `ЗД-007` из `docs/tree.yaml`.

## ЗД-007 (контракт)

- parent: РШ-010
- title: MonthViewService: фильтр вхождений по категории
- input_contract: `AccountRepository`, `ConfirmationRepository`, `CategoryRepository`;
  текущий `build(period, hideDone)`
- output_contract: `MonthViewService.build(period, hideDone, categoryFilter)` — вхождения,
  отфильтрованные по `ACCOUNT.category_id`; `null` = все, специальное значение `none` =
  `category_id IS NULL`; вызов без фильтра совместим
- test_refs: КП-007, КП-015
- write_files: `src/services/month-view-service.ts`, `tests/services/month-view-service.test.ts`
- parallel_group: pg-4
- depends_on: [ЗД-002]

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-007`, `РШ-010`, КП-007/015.
- `docs/arch/ИН-004/api/contracts.md`, `architecture.md`.
- `docs/initiatives/ИН-004/ТЗ.md`.
- код `src/services/`, `src/data/account-repository.ts`, `src/data/confirmation-repository.ts`.

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; тесты зелёные; узел ИК в `docs/tree.yaml` для ЗД-007.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-007; `docs/tree.yaml` — узел ИК ЗД-007.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI не менять; `run.json` и Handoff других шагов
  не читать. Секреты не читать.
