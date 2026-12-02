# Task Packet: ИН-004 / implementation — ЗД-008

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Контракт узла `ЗД-008` из `docs/tree.yaml`.

## ЗД-008 (контракт)

- parent: РШ-001
- title: S1: диалог подтверждения с суммой, чип категории, фильтр, кнопка-стрелка
- input_contract: `MonthViewService.build(period, hideDone, categoryFilter)`;
  `ConfirmationService.confirm(accountId, period, actualAmountMinor)`; `CategoryService.list()`
- output_contract: S1: D2 диалог с полем фактической суммы (предзаполнено `amount_minor`,
  валидация и ошибка поля); чип категории на карточке; панель фильтра (скрыта по умолчанию,
  пустое состояние); кнопка-стрелка способа оплаты при `payment_method ≠ NULL` вместо
  гиперссылки; у дохода кнопки нет
- ui_refs: `screen:home`, `dialog:confirm-amount`, `control:category-filter`,
  `control:payment-jump`, `card:account`
- test_refs: КП-001, КП-002, КП-003, КП-004, КП-007, КП-012
- write_files: `src/ui/screens/home.js`, `src/ui/screens/confirm-dialog.js`,
  `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`, `tests/ui/confirm-amount.e2e.spec.ts`
- parallel_group: pg-5
- depends_on: [ЗД-004, ЗД-005, ЗД-006, ЗД-007]

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-008`, `РШ-001`, КП-001…004/007/012.
- `docs/ui/ИН-004/UI-спецификация.md` и `docs/ui/ИН-004/prototype/` — принятый прототип.
- `docs/initiatives/ИН-004/ТЗ.md`.
- код `src/ui/`, `src/services/` (сервисы ЗД-004…007).

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; e2e-тесты `test_refs` зелёные; узел ИК в `docs/tree.yaml` для ЗД-008.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-008; `docs/tree.yaml` — узел ИК ЗД-008.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI-спецификацию не менять; `run.json` и Handoff
  других шагов не читать. Секреты не читать.
