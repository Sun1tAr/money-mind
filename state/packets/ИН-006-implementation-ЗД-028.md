# Task Packet: ИН-006 / implementation / ЗД-028

## Цель
Реализовать ЗД-028 «UI S1 — кнопка-переход по типу, лист CHOOSE, кнопка „Категории", меню» по TDD (e2e); оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-028, РШ-004, ТР/КП-016…019, КП-023
- `docs/ui/ИН-006/UI-спецификация.md` — §3 S1/CHOOSE/BR/AP/BA, §5
- `docs/ui/ИН-006/prototype/` — прототип S1/CHOOSE
- `src/services/payment-opener.ts` (ЗД-022)
- `src/ui/screens/categories.js` (ЗД-026)
- `src/ui/screens/home.js`, `src/ui/screens/choose-sheet.js`, `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`

## Контракт (из узла ЗД-028)
- S1: кнопка-переход вызывает `PaymentOpener.open` по типу (link → браузер, app → приложение, bank → CHOOSE).
- Лист CHOOSE — системный выбор приложения банка, пустое состояние «Нет приложений банков, доступных системе» + «Повторить» (Q002).
- Способ не настроен → тост «Способ оплаты не настроен» и переход к форме.
- Кнопка «Категории» → S5; в меню переходы.
- ui_refs: screen:home, sheet:choose-bank, control:payment-jump.
- test_refs: КП-016…019, КП-023.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (4) + ИК.

## Выход
- Код/стили/тесты; узел ИК в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): ЗД-028 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/ui/screens/home.js`, `src/ui/screens/choose-sheet.js`, `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts`, `docs/tree.yaml` (только узел ИК для ЗД-028).

## Критерий приёмки шага
- e2e зелёные; КП-016…019/023 покрыты; существующие тесты не сломаны. Интеграция в `app.js` — ЗД-029.
