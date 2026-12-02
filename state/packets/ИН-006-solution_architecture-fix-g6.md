# Task Packet: ИН-006 / solution_architecture / правка по G6 (DEF-01/02/05)

## Цель
Исправить проектную проблему перехода в банк и листа CHOOSE, выявленную ревью G6 (DEF-01, DEF-02, DEF-05), и обновить архитектуру/контракты/ADR так, чтобы КП-022 был достижим. UI не реализовывать — только проектные артефакты.

## Находки ревью (читать `docs/reviews/ИН-006/ЗД-021-022.md`, `ЗД-026-029.md`)
- **DEF-02 (Blocker):** формат `bank://pay?requisite=…` неработоспособен: `<queries>` не объявляет scheme `bank`, а `openBank` делает предпроверку `queryIntentActivities` (Android 11+ фильтрует по видимости → ложный `no-handler`); схема не зарегистрирована банками → КП-022 недостижим.
- **DEF-01 (Blocker):** режим «Банк»: стрелка вызывает `PaymentOpener.open('bank', …)`, который сразу выполняет внешний переход, после чего открывается HTML-лист CHOOSE с `onSelect: () => {}` (переход не связан с выбором; лист «мёртвый»).
- **DEF-05 (Info):** CHOOSE показывает все launcher-приложения, а не банки.

## Входы (читать только это)
- `docs/reviews/ИН-006/ЗД-021-022.md`
- `docs/reviews/ИН-006/ЗД-026-029.md`
- `docs/arch/ИН-006/architecture.md`, `contracts.md`, `runtime.md`, `threat-model.md`, `adr/001-payment-open-dispatch.md`, `adr/002-system-app-selection.md`
- `docs/ui/ИН-006/UI-спецификация.md` — S1/CHOOSE/BR/AP/BA
- `docs/tree.yaml` — РШ-004…008, ТР-015…022, КП-016…023
- `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/java/com/b4e/moneymind/ExternalNavigationPlugin.java`, `src/native/external-navigation.ts`, `src/services/payment-opener.ts`, `src/ui/screens/home.js`, `src/ui/screens/choose-sheet.js`

## Бюджет
- Файлов: 10, строк: 1200, проходов: 1. Вне бюджета — `BLOCKED`.

## Выход
- Обновлённые `docs/arch/ИН-006/**` (architecture/contracts/ADR) с рабочим механизмом перехода в банк и описанием потока CHOOSE (выбор → переход), достижимым КП-022; при необходимости — правка UI-спецификации (S1/CHOOSE).
- Handoff по форме `lean-context` §3: что изменено, новый механизм (конкретно: action/URI/видимость/предпроверка), влияние на F-03 и остаточный риск TM-N7, что должен реализовать `implementer`.

## Запись
- `docs/arch/ИН-006/**`, `docs/ui/ИН-006/UI-спецификация.md`

## Критерий приёмки шага
- Механизм перехода в банк работоспособен (без visibility-предпроверки, ложно дающей `no-handler`) и не требует собственного справочника банков (Q002); поток CHOOSE: список → выбор → переход; КП-022 достижим; ADR/контракты согласованы.
