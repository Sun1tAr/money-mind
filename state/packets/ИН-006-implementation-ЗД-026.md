# Task Packet: ИН-006 / implementation / ЗД-026

## Цель
Реализовать ЗД-026 «UI S5 Категории, D4 (переименование), D5 (удаление с подтверждением)» по TDD (e2e); оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-026, РШ-011, ТР/КП-024, КП-025, КП-026
- `docs/ui/ИН-006/UI-спецификация.md` — §3 S5/D4/D5, §5 (тексты)
- `docs/ui/ИН-006/prototype/` — прототип S5/D4/D5 (эталон)
- `src/services/category-service.ts` (ЗД-024)
- `src/ui/screens/categories.js`, `src/ui/styles/categories.css`, `tests/ui/categories.e2e.spec.ts`
- `src/ui/screens/category-dialog.js`, `src/ui/screens/delete-dialog.js` (образцы диалогов ИН-004)

## Контракт (из узла ЗД-026)
- Экран S5: список категорий (имя, «N счетов», действие «переименовать»/«удалить»), пустое состояние.
- D4 — переименование с валидацией и ошибкой имени.
- D5 — подтверждение удаления с текстом (при наличии «есть N счетов», при отсутствии — без) и счётом счетов; после удаления — счета «Без категории» и удалённые счета.
- ui_refs: screen:categories, dialog:rename-category, dialog:delete-category.
- test_refs: КП-024, КП-025, КП-026.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (3) + ИК.

## Выход
- Экран/стили/тесты; узел ИК в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): ЗД-026 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/ui/screens/categories.js`, `src/ui/styles/categories.css`, `tests/ui/categories.e2e.spec.ts`, `docs/tree.yaml` (только узел ИК для ЗД-026).

## Критерий приёмки шага
- e2e-тесты зелёные; КП-024/025/026 покрыты в UI; существующие тесты не сломаны. Интеграция в `app.js` — ЗД-029 (не в этой задаче).
