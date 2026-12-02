# Task Packet: ИН-004 / implementation — ЗД-009

## Роль и режим

`implementer`, TDD, строго в рамках одной ЗД. Контракт узла `ЗД-009` из `docs/tree.yaml`.

## ЗД-009 (контракт)

- parent: РШ-004
- title: S2/S3: категория и D3, переключатель способа оплаты, скрытие у доходов
- input_contract: `AccountService.create/update`; `CategoryService.list/create`; `Validation`
- output_contract: S2/S3: селект категории и D3 «Новая категория»; сегментированный
  переключатель способа оплаты (три режима) с полем значения; блок способа оплаты не
  рендерится при `type=in`; прежнее поле-гиперссылка «Где оплачивать» отсутствует
- ui_refs: `screen:create`, `screen:edit`, `dialog:new-category`, `component:payment-toggle`
- test_refs: КП-005, КП-006, КП-008, КП-009, КП-010, КП-011, КП-013, КП-014
- write_files: `src/ui/screens/account-form.js`, `src/ui/screens/category-dialog.js`,
  `src/ui/styles/form.css`, `tests/ui/account-form.e2e.spec.ts`
- parallel_group: pg-5
- depends_on: [ЗД-004, ЗД-006, ЗД-007]

## Входы (читать только это)

- `docs/tree.yaml` — узлы `ЗД-009`, `РШ-004`, КП-005…006/008…011/013…014.
- `docs/ui/ИН-004/UI-спецификация.md` и `docs/ui/ИН-004/prototype/` — принятый прототип.
- `docs/initiatives/ИН-004/ТЗ.md`.
- код `src/ui/`, `src/services/` (сервисы ЗД-004/006/007).

## Бюджет

- Реализация: 1 основной проход; файлов и строк — по `lean-context`.

## Выход

- Изменения по `write_files`; e2e-тесты `test_refs` зелёные; узел ИК в `docs/tree.yaml` для ЗД-009.
- Handoff по форме раздела 3 стандарта LAA.

## Запись

- Файлы из `write_files` ЗД-009; `docs/tree.yaml` — узел ИК ЗД-009.

## Ограничения

- Другие ЗД не реализовывать; архитектуру/ТЗ/UI-спецификацию не менять; `run.json` и Handoff
  других шагов не читать. Секреты не читать.
