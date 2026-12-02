# Task Packet: ИН-006 / implementation / ЗД-029

## Цель
Реализовать ЗД-029 «Интеграция UI — подключить PaymentOpener, CategoryService, экраны и меню» по TDD (e2e); оформить узел ИК.

## Входы (читать только это)
- `docs/tree.yaml` — узлы ЗД-029, РШ-001, ТР/КП-016, КП-020, КП-024, КП-028
- `src/ui/app.js`, `src/ui/index.html`
- `src/ui/screens/categories.js` (ЗД-026), `account-form.js`/`pick-sheet.js` (ЗД-027), `home.js`/`choose-sheet.js` (ЗД-028)
- `src/services/payment-opener.ts` (ЗД-022), `category-service.ts` (ЗД-024), `account-service.ts` (ЗД-025)
- `src/native/external-navigation.ts` (ЗД-021)
- `tests/ui/navigation.e2e.spec.ts`

## Контракт (из узла ЗД-029)
- `app.js` создаёт и подключает `PaymentOpener`, `CategoryService` и нативный мост в контекст приложения.
- `index.html` подключает стили ИН-006.
- Маршруты S5/PICK/CHOOSE доступны; регресс экранов S1–S4 и навигации сохранён.
- ui_refs: screen:home.
- test_refs: КП-016, КП-020, КП-024, КП-028.

## Бюджет
- Реализация: 1 основной проход; файлов — по `write_files` (3) + ИК.

## Выход
- Код/разметка/тесты; узел ИК в `docs/tree.yaml`; коммит(ы) `b4e(ИН-006/impl): ЗД-029 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/ui/app.js`, `src/ui/index.html`, `tests/ui/navigation.e2e.spec.ts`, `docs/tree.yaml` (только узел ИК для ЗД-029).

## Критерий приёмки шага
- e2e зелёные (маршруты S5/PICK/CHOOSE, регресс S1–S4); КП-016/020/024/028 покрыты; существующие тесты не сломаны.
