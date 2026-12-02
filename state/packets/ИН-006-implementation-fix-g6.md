# Task Packet: ИН-006 / implementation / правка по G6 (DEF-01/02/04/05)

## Цель
Устранить дефекты ревью G6 в коде: DEF-01, DEF-02, DEF-05 (переход в банк/CHOOSE) и DEF-04 (уникальность имени при создании категории). Работать по новому механизму из ADR-006.

## Входы (читать только это)
- `docs/reviews/ИН-006/ЗД-021-022.md`, `ЗД-026-029.md`, `ЗД-023-025.md`
- `docs/arch/ИН-006/adr/006-bank-transition-mechanism.md`
- `docs/arch/ИН-006/contracts.md` — §1/§3/§5/§6
- `docs/arch/ИН-006/architecture.md` — §4/§5/§6
- `docs/tree.yaml` — КП-016…023, КП-024, РШ-004/007/008/010
- `src/ui/screens/home.js`, `src/ui/screens/choose-sheet.js`, `src/services/payment-opener.ts`, `src/native/external-navigation.ts`, `src/services/category-service.ts`
- `android/app/src/main/java/com/b4e/moneymind/ExternalNavigationPlugin.java`, `android/app/src/main/AndroidManifest.xml`
- `tests/services/payment-opener.test.ts`, `tests/device/external-navigation.test.ts`, `tests/ui/home.e2e.spec.ts`, `tests/ui/navigation.e2e.spec.ts`, `tests/services/category-service.test.ts`

## Что сделать (по ADR-006)
- **DEF-01:** `home.js` — режим «Банк»: один вызов `openPayment('bank', value)` (он открывает системный chooser); убрать предварительный `openPayment` до листа; `not-configured` → `payNotConfigured`, `no-handler` → тост. Удалить `listBankApps` и импорт `openChooseSheet`.
- **DEF-05:** удалить `src/ui/screens/choose-sheet.js` (системный chooser вместо HTML-листа).
- **DEF-02:** `ExternalNavigationPlugin.java` — убрать предпроверку `queryIntentActivities`; `Intent(ACTION_VIEW, Uri.parse(value))` + `ClipData`/буфер обмена; `startActivity(Intent.createChooser(intent, "Выберите приложение банка"))`; `ActivityNotFoundException` → `no-handler`. `AndroidManifest.xml` — убрать `<intent>` ACTION_VIEW/https (оставить MAIN/LAUNCHER).
- **DEF-04:** `CategoryService.create` — проверять уникальность имени (как `rename`), переиспользуя `validateCategoryName`/`normalizeCategoryName`.
- Обновить доккомментарии F-03 в `payment-opener.ts`/`external-navigation.ts` (предпроверки нет).
- Тесты: обновить `payment-opener.test.ts`, `external-navigation.test.ts`, `home.e2e.spec.ts`, `navigation.e2e.spec.ts` (нет «мёртвого» листа; chooser/тост), `category-service.test.ts` (DEF-04); удалить/переписать тесты CHOOSE-листа.
- Обновить узлы ИК затронутых ЗД (ЗД-021/022/024/028) в `docs/tree.yaml` (новые commit).

## Бюджет
- Правка: 1 основной проход по конкретным замечаниям; вне бюджета — `BLOCKED`.

## Выход
- Исправленный код и тесты; обновлённые узлы ИК; коммит(ы) `b4e(ИН-006/impl): fix DEF-01/02/04/05 …`.
- Handoff по форме `lean-context` §3.

## Запись
- `src/ui/screens/home.js`, `src/ui/screens/choose-sheet.js` (удаление), `src/services/payment-opener.ts`, `src/native/external-navigation.ts`, `src/services/category-service.ts`, `android/app/src/main/java/com/b4e/moneymind/ExternalNavigationPlugin.java`, `android/app/src/main/AndroidManifest.xml`, `tests/**`, `docs/tree.yaml` (узлы ИК затронутых ЗД).

## Критерий приёмки шага
- DEF-01/02/04/05 устранены; тесты зелёные; КП-016…023/024 по-прежнему покрыты; Android-сборка недоступна — Java/манифест отметить в Handoff.
