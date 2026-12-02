# Task Packet: ИН-006 / implementation / ЗД-027

## Цель
Реализовать ЗД-027 «UI S2/S3 — поле „Приложение" и лист PICK (выбор приложения)» по TDD (e2e); оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-027, РШ-005, ТР/КП-020, КП-021
- `docs/ui/ИН-006/UI-спецификация.md` — §3 S2/S3/PICK, §5 (тексты)
- `docs/ui/ИН-006/prototype/` — прототип S2/S3/PICK
- `src/services/payment-opener.ts` (ЗД-022) — `listInstalledApps`
- `src/services/account-service.ts` (ЗД-025)
- `src/ui/screens/account-form.js`, `src/ui/screens/pick-sheet.js`, `src/ui/styles/form.css`, `tests/ui/account-form.e2e.spec.ts`

## Контракт (из узла ЗД-027)
- Поле «Приложение» в формах «Создать»/«Изменить» (выбранное приложение или «Не выбрано»).
- Лист PICK — список приложений (иконка + имя) из `listInstalledApps`, пустое состояние «Система не вернула список приложений» + «Повторить» (Q001).
- Выбор сохраняется при сохранении и при переоткрытии S3.
- ui_refs: screen:create, screen:edit, sheet:pick-app.
- test_refs: КП-020, КП-021.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (4) + ИК.

## Выход
- Код/стили/тесты; узел ИК в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): ЗД-027 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/ui/screens/account-form.js`, `src/ui/screens/pick-sheet.js`, `src/ui/styles/form.css`, `tests/ui/account-form.e2e.spec.ts`, `docs/tree.yaml` (только узел ИК для ЗД-027).

## Критерий приёмки шага
- e2e зелёные; КП-020/021 покрыты; существующие тесты не сломаны. Интеграция в `app.js` — ЗД-029.
