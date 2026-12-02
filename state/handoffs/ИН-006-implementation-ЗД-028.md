# Handoff: ИН-006 / implementation / ЗД-028

STATUS: READY_FOR_REVIEW  COMMIT: d784d12 (код+тесты), 8dfb8e8 (ИК-039)

## Выполнено
- `src/ui/screens/home.js`: S1 кнопка-стрелка → `PaymentOpener.open` по типу (link→браузер, app→приложение, bank→CHOOSE); «способ не настроен» → тост + переход к форме; кнопка «Категории» → S5.
- `src/ui/screens/choose-sheet.js` (новый): лист CHOOSE — системный выбор банка, пустое состояние «Нет приложений банков…» + «Повторить» (Q002).
- `src/ui/styles/home.css`, `tests/ui/home.e2e.spec.ts` (+9).
- `docs/tree.yaml`: `ИК-039` (parent ЗД-028, test_refs КП-016…019/023).

## Решения
- Мок `PaymentOpener` на границе порта (F-02); внешние переходы подтверждаются вызовом порта.
- CHOOSE на компонентах ДС; источник — `listInstalledApps()` (ADR-002); своего справочника банков нет (КП-023).
- `app.js`/`index.html` не трогал (ЗД-029).

## Проверки
- home e2e 27/27; полный e2e 85/85; unit 250/250; lint/typecheck/build ok.

## Осталось
- Внешние intent/chooser — ручная проверка на устройстве.
- Маршрут S5 в `app.js` — ЗД-029.

## Ограничения
- Контракт `PaymentOpener` не менялся; секреты не читались.

## Для следующего шага
- Reviewer: diff `d784d12`/`8dfb8e8`, КП-016…019/023.
